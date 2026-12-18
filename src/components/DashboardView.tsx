import { useState } from 'react';
import {
  LayoutDashboard,
  Plus,
  Trash2,
  MapPin,
  LogOut,
  Users,
  TrainFront,
  Compass,
  Sparkles,
  Check,
} from 'lucide-react';
import type { AppView, AuthUser, SavedTrip } from '../types';
import { formatCurrency } from '../utils/travelLogic';

interface DashboardViewProps {
  user: AuthUser | null;
  trips: SavedTrip[];
  onResumeTrip: (trip: SavedTrip) => void;
  onDeleteTrip: (id: string) => Promise<void>;
  onNavigate: (view: AppView) => void;
  onOpenAuth: () => void;
  onLogout: () => void;
  onUpdateProfile: (updates: Partial<AuthUser>) => Promise<void>;
}

export function DashboardView({
  user,
  trips,
  onResumeTrip,
  onDeleteTrip,
  onNavigate,
  onOpenAuth,
  onLogout,
  onUpdateProfile,
}: DashboardViewProps) {
  const [homeCity, setHomeCity] = useState(user?.homeCity || 'Nellore, India');
  const [currency, setCurrency] = useState<'INR' | 'USD'>(user?.preferredCurrency || 'INR');
  const [savedFlag, setSavedFlag] = useState(false);

  const handleProfileSave = async () => {
    await onUpdateProfile({ homeCity, preferredCurrency: currency });
    setSavedFlag(true);
    setTimeout(() => setSavedFlag(false), 2000);
  };

  return (
    <div className="mx-auto max-w-[1320px] px-5 py-8 md:px-10 text-white space-y-8">
      {/* Top Welcome Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-white/15 bg-[#0D132E]/90 p-6">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#B58AFF]">
            <LayoutDashboard className="h-4 w-4" />
            <span>ELITE TRAVELLERS Workspace</span>
          </div>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold">
            {user ? `Welcome back, ${user.name}` : 'Traveller Command Dashboard'}
          </h1>
          <p className="mt-1 text-sm text-slate-300">
            Resume your saved itineraries, launch multi-agent planners, or jump into squad chats.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('plan')}
            className="purple-gradient-btn flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Plan New Trip</span>
          </button>
          {user ? (
            <button
              type="button"
              onClick={onLogout}
              className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-white/10 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign Out</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-white/10 cursor-pointer"
            >
              <span>Sign In to Sync</span>
            </button>
          )}
        </div>
      </div>

      {/* Quick Jump Modules */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'AI Travel Assistant', view: 'plan' as AppView, icon: Sparkles, desc: '11-agent itinerary & chat' },
          { label: 'Group Travel & Chat', view: 'groups' as AppView, icon: Users, desc: 'Real-time squad planning' },
          { label: 'Transport & Hotels', view: 'transport' as AppView, icon: TrainFront, desc: 'IRCTC, RedBus & flights' },
          { label: 'Google Satellite Map', view: 'explore' as AppView, icon: Compass, desc: 'Routes & live GPS sharing' },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => onNavigate(item.view)}
              className="glass-card rounded-2xl p-4 text-left cursor-pointer"
            >
              <Icon className="h-6 w-6 text-[#B58AFF]" />
              <div className="mt-2 font-display text-base font-bold">{item.label}</div>
              <div className="text-xs text-slate-400 mt-0.5">{item.desc}</div>
            </button>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        {/* Saved Trips */}
        <div className="rounded-3xl border border-white/15 bg-[#0D132E]/90 p-6 space-y-4">
          <h2 className="font-display text-xl font-bold">My Trips & Itineraries</h2>
          {trips.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/15 p-6 text-center text-sm text-slate-400">
              No saved trips yet. Plan a new trip to save it here.
            </div>
          ) : (
            <div className="space-y-3">
              {trips.map((trip) => (
                <div
                  key={trip.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 p-4"
                >
                  <div>
                    <div className="font-semibold text-white flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-[#B58AFF]" />
                      <span>{trip.title}</span>
                    </div>
                    <div className="mt-1 text-xs text-slate-400 font-mono-nums">
                      {trip.days} days · {trip.travellers} travellers · Cap{' '}
                      {formatCurrency(trip.budgetCap, trip.currency)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onResumeTrip(trip)}
                      className="rounded-xl bg-[#7138F5] px-3.5 py-2 text-xs font-semibold text-white hover:brightness-110 cursor-pointer"
                    >
                      Resume Plan
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteTrip(trip.id)}
                      aria-label={`Delete ${trip.title}`}
                      className="rounded-xl border border-white/15 bg-white/5 p-2 text-slate-300 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Profile & Settings */}
        <div className="rounded-3xl border border-white/15 bg-[#0D132E]/90 p-6 space-y-4">
          <h2 className="font-display text-xl font-bold">Profile & Preferences</h2>
          {user ? (
            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-xs text-slate-400">Home City</label>
                <input
                  type="text"
                  value={homeCity}
                  onChange={(e) => setHomeCity(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">Preferred Currency</label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as 'INR' | 'USD')}
                  className="w-full rounded-xl border border-white/15 bg-[#080D20] px-3.5 py-2 text-sm text-white"
                >
                  <option value="INR">INR (₹) — Indian Rupees</option>
                  <option value="USD">USD ($) — US Dollars</option>
                </select>
              </div>
              <button
                type="button"
                onClick={() => void handleProfileSave()}
                className="purple-gradient-btn w-full rounded-xl py-2.5 text-sm font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {savedFlag && <Check className="h-4 w-4" />}
                <span>{savedFlag ? 'Preferences Saved' : 'Save Preferences'}</span>
              </button>
            </div>
          ) : (
            <p className="text-sm text-slate-300">
              Sign in or create an account to persist your home city, saved destinations, and
              traveller preferences.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
