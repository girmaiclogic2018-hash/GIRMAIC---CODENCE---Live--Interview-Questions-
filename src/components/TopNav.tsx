import { useEffect, useRef, useState } from 'react';
import { LogOut, ShieldCheck, UserRound } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { AppView } from '../types.ts';
import { GirmaicEmblem, TibebBand } from './TibebMotif.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';

interface TopNavProps {
  activeView: AppView;
  isLive: boolean;
  historyCount: number;
  currentUser: User | null;
  isAdmin: boolean;
  onNavigate: (view: AppView) => void;
  onPrimaryAction: () => void;
  onOpenAuth: (portal: 'user' | 'admin', mode?: 'signin' | 'signup') => void;
  onSignOut: () => void;
}

export function TopNav({
  activeView,
  isLive,
  historyCount,
  currentUser,
  isAdmin,
  onNavigate,
  onPrimaryAction,
  onOpenAuth,
  onSignOut,
}: TopNavProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [menuOpen]);

  const navItems: Array<{ id: AppView; label: string }> = [
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'practice', label: 'Practice' },
    { id: 'questions', label: 'Questions' },
    { id: 'feedback', label: 'Feedback' },
    { id: 'history', label: historyCount > 0 ? `History (${historyCount})` : 'History' },
  ];
  if (isAdmin) {
    navItems.push({ id: 'admin', label: 'Admin' });
  }

  const userInitial = (currentUser?.displayName || currentUser?.email || 'U')
    .trim()
    .charAt(0)
    .toUpperCase();

  return (
    <header className="sticky top-0 z-30 bg-[#FAF6EE]/95 backdrop-blur-md border-b border-line-strong/80 shadow-xs">
      {/* Rich woven Habesha tibeb crown ribbon */}
      <TibebBand height={12} />

      <div className="mx-auto flex h-14 sm:h-16 max-w-[1280px] items-center justify-between gap-3 sm:gap-5 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Sculpted single-line brand wordmark with geometric emblem */}
        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          className="inline-flex items-center gap-2 font-display text-base sm:text-lg font-bold tracking-[0.09em] text-ink whitespace-nowrap shrink-0 cursor-pointer hover:text-accent transition-colors"
        >
          <GirmaicEmblem className="h-7 w-7 sm:h-8 sm:w-8 shrink-0" />
          <span>GIRMAIC CADENCE</span>
        </button>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav aria-label="Primary" className="hidden lg:flex items-center gap-6 text-sm font-medium">
          {navItems.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active ? 'text-accent font-semibold' : 'text-ink-secondary hover:text-ink'
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute inset-x-0 -bottom-[20px] flex justify-center">
                    <span className="h-[2px] w-full bg-gold" />
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Install, Account, Primary Action */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <div className="hidden sm:block">
            <PWAInstallButton compact />
          </div>

          {currentUser ? (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-expanded={menuOpen}
                aria-label="Account menu"
                className="inline-flex items-center gap-2 rounded-full border border-line-strong bg-[#FFFDF8] pl-1 pr-2.5 py-1 text-xs font-medium text-ink hover:border-accent cursor-pointer transition-colors whitespace-nowrap shrink-0"
              >
                {currentUser.photoURL ? (
                  <img
                    src={currentUser.photoURL}
                    alt={currentUser.displayName || 'Account'}
                    className="h-6 w-6 rounded-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent text-[11px] font-semibold text-white">
                    {userInitial}
                  </span>
                )}
                <span className="hidden sm:inline max-w-[96px] truncate">
                  {currentUser.displayName?.split(' ')[0] || 'Account'}
                </span>
              </button>

              {menuOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl border border-line-strong bg-[#FFFDF8] p-2 shadow-xl z-40">
                  <div className="border-b border-line/70 px-3 py-2 mb-1">
                    <p className="text-xs font-semibold text-ink truncate">
                      {currentUser.displayName || 'Learner'}
                    </p>
                    <p className="text-[11px] text-ink-muted truncate">{currentUser.email}</p>
                    {isAdmin && (
                      <p className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-accent">
                        <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                        Verified Admin
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onNavigate('dashboard');
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-ink hover:bg-surface-muted cursor-pointer text-left"
                  >
                    <UserRound className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                    My Dashboard
                  </button>
                  {isAdmin ? (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onNavigate('admin');
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-accent hover:bg-accent-soft cursor-pointer text-left"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      Admin Console
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenAuth('admin', 'signin');
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-ink-secondary hover:bg-surface-muted cursor-pointer text-left"
                    >
                      <ShieldCheck className="h-3.5 w-3.5 text-gold" aria-hidden="true" />
                      Admin Portal
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onSignOut();
                    }}
                    className="mt-1 flex w-full items-center gap-2 rounded-lg border-t border-line/60 px-3 py-2 pt-2.5 text-xs font-medium text-clay hover:bg-clay-soft cursor-pointer text-left"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onOpenAuth('user', 'signin')}
              className="inline-flex items-center gap-1.5 rounded-md border border-line-strong bg-[#FFFDF8] px-2.5 sm:px-3 py-1.5 text-xs font-medium text-ink hover:border-accent hover:text-accent cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              <UserRound className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span>Sign In</span>
            </button>
          )}

          <button
            type="button"
            onClick={onPrimaryAction}
            className={`px-3 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              isLive
                ? 'bg-clay text-white hover:bg-[#742219]'
                : 'bg-accent text-white hover:bg-accent-hover'
            }`}
          >
            {isLive ? 'End & Analyze' : 'Start'}
          </button>
        </div>
      </div>
    </header>
  );
}

