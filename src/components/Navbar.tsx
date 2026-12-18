import { Sun, Moon, User, Menu, X, LayoutDashboard } from 'lucide-react';
import { useState } from 'react';
import type { AppView, AuthUser } from '../types';

interface NavbarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  user: AuthUser | null;
  onOpenAuth: () => void;
}

const NAV_ITEMS: Array<{ id: AppView; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'plan', label: 'Plan Trip' },
  { id: 'explore', label: 'Explore' },
  { id: 'groups', label: 'Group Chat' },
  { id: 'about', label: 'About' },
];

export function Navbar({
  activeView,
  onNavigate,
  isDark,
  onToggleTheme,
  user,
  onOpenAuth,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (view: AppView) => {
    onNavigate(view);
    setMobileOpen(false);
  };

  return (
    <header className="relative z-40 w-full">
      <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-2 sm:gap-6 px-3.5 sm:px-5 py-3.5 sm:py-4 md:px-10">
        {/* Left: Brand Logo with Orbit Icon */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="flex min-w-0 items-center gap-2 sm:gap-3 text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B58AFF] rounded-lg"
        >
          <span className="relative flex h-7 w-7 sm:h-9 sm:w-9 items-center justify-center shrink-0">
            <svg viewBox="0 0 40 40" className="h-7 w-7 sm:h-9 sm:w-9" aria-hidden="true">
              <defs>
                <linearGradient id="orbitGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#B58AFF" />
                  <stop offset="100%" stopColor="#7138F5" />
                </linearGradient>
              </defs>
              <circle cx="20" cy="20" r="10.5" fill="none" stroke="url(#orbitGrad)" strokeWidth="2.4" />
              <ellipse
                cx="20"
                cy="20"
                rx="18"
                ry="6.5"
                transform="rotate(-26 20 20)"
                fill="none"
                stroke="#B58AFF"
                strokeWidth="2.2"
              />
              <circle cx="31" cy="11" r="2.3" fill="#B58AFF" />
            </svg>
          </span>
          <span className="font-display text-[15px] sm:text-xl font-bold tracking-tight whitespace-nowrap">
            <span className={activeView === 'home' || isDark ? 'text-white' : 'text-slate-900'}>
              ELITE{' '}
            </span>
            <span className="text-[#9E72FF]">TRAVELLERS</span>
          </span>
        </button>

        {/* Center: 5 Navigation Links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-2 lg:gap-4"
        >
          {NAV_ITEMS.map((item) => {
            const isActive =
              activeView === item.id ||
              (item.id === 'plan' && activeView === 'transport');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-[#261D4F]/85 text-white border border-white/15 shadow-sm'
                    : activeView === 'home' || isDark
                    ? 'text-slate-200/90 hover:text-white hover:bg-white/10'
                    : 'text-slate-700 hover:text-slate-950 hover:bg-slate-200/70'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Right: Light/Dark Mode Toggle + Sign In / Dashboard */}
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className={`flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full border transition-colors cursor-pointer ${
              activeView === 'home' || isDark
                ? 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/15'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {user ? (
            <button
              type="button"
              onClick={() => handleNav('dashboard')}
              className="purple-gradient-btn flex items-center gap-1.5 sm:gap-2 rounded-full px-3 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LayoutDashboard className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span className="max-w-[80px] sm:max-w-[110px] truncate">{user.name.split(' ')[0]}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="purple-gradient-btn flex items-center gap-1.5 sm:gap-2 rounded-full px-3 sm:px-5 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <User className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span>Sign In</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            className={`flex md:hidden h-8 w-8 items-center justify-center rounded-full border transition-colors cursor-pointer ${
              activeView === 'home' || isDark
                ? 'border-white/15 bg-white/10 text-white'
                : 'border-slate-300 bg-white text-slate-800'
            }`}
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden mx-4 mb-3 rounded-2xl glass-panel p-3 flex flex-col gap-1">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              className={`w-full text-left px-4 py-2.5 rounded-xl text-sm font-medium ${
                activeView === item.id
                  ? 'bg-[#7138F5] text-white'
                  : 'text-slate-200 hover:bg-white/10'
              }`}
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => handleNav('transport')}
            className="w-full text-left px-4 py-2.5 rounded-xl text-sm font-medium text-slate-200 hover:bg-white/10"
          >
            Transport & Hotels
          </button>
          <button
            type="button"
            onClick={() => handleNav('dashboard')}
            className="w-full text-left px-4 py-2.5 rounded-xl text-sm font-medium text-slate-200 hover:bg-white/10"
          >
            Dashboard
          </button>
        </div>
      )}
    </header>
  );
}
