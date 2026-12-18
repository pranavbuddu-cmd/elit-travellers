import { useEffect, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import type {
  AppView,
  AuthUser,
  GeneratedTripPlan,
  SavedTrip,
  SearchQueryParams,
} from './types';
import { Navbar } from './components/Navbar';
import { HomeView } from './components/HomeView';
import { PlanTripView } from './components/PlanTripView';
import { TransportView } from './components/TransportView';
import { ExploreMapView } from './components/ExploreMapView';
import { GroupChatView } from './components/GroupChatView';
import { DashboardView } from './components/DashboardView';
import { AboutView } from './components/AboutView';
import { AuthModal } from './components/AuthModal';

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
const MAPS_LIBRARIES = ['places', 'routes', 'marker'];

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('home');
  const [isDark, setIsDark] = useState(true);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('et_auth_token'));
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [trips, setTrips] = useState<SavedTrip[]>([]);
  const [planQuery, setPlanQuery] = useState<Partial<SearchQueryParams>>({
    origin: 'Nellore',
    destination: 'Goa',
    days: 4,
    travellers: 4,
    budgetTier: 'mid',
  });
  const [activeTripPlan, setActiveTripPlan] = useState<GeneratedTripPlan | null>(null);
  const [transportRoute, setTransportRoute] = useState({ origin: 'Nellore', destination: 'Goa' });

  // Sync dark/light class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDark]);

  // Listen for Google Maps Demo Key quota events
  useEffect(() => {
    const onQuota = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  // Load authenticated user if token exists
  useEffect(() => {
    if (!token) return;
    fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.user) setUser(data.user);
      })
      .catch(() => undefined);
  }, [token]);

  // Load saved trips
  useEffect(() => {
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    fetch('/api/trips', { headers })
      .then((r) => r.json())
      .then((data: { trips?: SavedTrip[] }) => {
        if (Array.isArray(data.trips)) setTrips(data.trips);
      })
      .catch(() => undefined);
  }, [token]);

  const handleAuthenticated = (authedUser: AuthUser, newToken: string) => {
    setUser(authedUser);
    setToken(newToken);
    localStorage.setItem('et_auth_token', newToken);
  };

  const handleLogout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('et_auth_token');
  };

  const handleStartPlanning = (params?: Partial<SearchQueryParams>) => {
    if (params) {
      setPlanQuery((prev) => ({ ...prev, ...params }));
      if (params.destination) {
        setTransportRoute((prev) => ({
          origin: params.origin || prev.origin,
          destination: params.destination!,
        }));
      }
    }
    setActiveView('plan');
  };

  const handleSaveTrip = async (tripInput: Partial<SavedTrip>) => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch('/api/trips', {
      method: 'POST',
      headers,
      body: JSON.stringify(tripInput),
    });
    const data = await res.json();
    if (res.ok && data.trip) {
      setTrips((prev) => [data.trip, ...prev]);
    }
  };

  const handleDeleteTrip = async (id: string) => {
    const res = await fetch(`/api/trips/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setTrips((prev) => prev.filter((t) => t.id !== id));
    }
  };

  const handleResumeTrip = (trip: SavedTrip) => {
    setPlanQuery({
      origin: trip.origin,
      destination: trip.destination,
      startDate: trip.startDate,
      days: trip.days,
      travellers: trip.travellers,
      budgetTier: trip.budgetTier,
      customBudgetCap: trip.budgetCap,
    });
    if (trip.planData && (trip.planData as GeneratedTripPlan).days) {
      setActiveTripPlan(trip.planData as GeneratedTripPlan);
    }
    setActiveView('plan');
  };

  const handleUpdateProfile = async (updates: Partial<AuthUser>) => {
    if (!token) return;
    const res = await fetch('/api/auth/profile', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(updates),
    });
    const data = await res.json();
    if (res.ok && data.user) {
      setUser(data.user);
    }
  };

  return (
    <APIProvider apiKey={MAPS_API_KEY} libraries={MAPS_LIBRARIES}>
      <div
        className={`min-h-screen overflow-x-clip transition-colors duration-200 ${
          activeView === 'home'
            ? 'text-white'
            : isDark
            ? 'bg-[#080D20] text-white'
            : 'bg-slate-100 text-slate-900'
        }`}
      >
        {gmpQuotaExceeded && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-amber-950 hover:text-amber-800"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
          </div>
        )}

        <Navbar
          activeView={activeView}
          onNavigate={setActiveView}
          isDark={isDark}
          onToggleTheme={() => setIsDark((d) => !d)}
          user={user}
          onOpenAuth={() => setAuthModalOpen(true)}
        />

        <main>
          {activeView === 'home' && (
            <HomeView onStartPlanning={handleStartPlanning} onNavigate={setActiveView} />
          )}

          {activeView === 'plan' && (
            <PlanTripView
              initialQuery={planQuery}
              activeTripPlan={activeTripPlan}
              onPlanGenerated={(plan, query) => {
                setActiveTripPlan(plan);
                setPlanQuery(query);
              }}
              onNavigate={setActiveView}
              onSaveTrip={handleSaveTrip}
              onOpenTransport={(origin, destination) => {
                setTransportRoute({ origin, destination });
                setActiveView('transport');
              }}
            />
          )}

          {activeView === 'transport' && (
            <TransportView
              initialOrigin={transportRoute.origin}
              initialDestination={transportRoute.destination}
            />
          )}

          {activeView === 'explore' && (
            <ExploreMapView
              activeTripPlan={activeTripPlan}
              initialDestination={planQuery.destination}
            />
          )}

          {activeView === 'groups' && <GroupChatView user={user} />}

          {activeView === 'dashboard' && (
            <DashboardView
              user={user}
              trips={trips}
              onResumeTrip={handleResumeTrip}
              onDeleteTrip={handleDeleteTrip}
              onNavigate={setActiveView}
              onOpenAuth={() => setAuthModalOpen(true)}
              onLogout={handleLogout}
              onUpdateProfile={handleUpdateProfile}
            />
          )}

          {activeView === 'about' && <AboutView />}
        </main>

        <AuthModal
          open={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          onAuthenticated={handleAuthenticated}
        />
      </div>
    </APIProvider>
  );
}
