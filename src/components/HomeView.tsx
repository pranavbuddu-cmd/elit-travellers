import { useState, type FormEvent } from 'react';
import {
  Sparkles,
  ArrowRight,
  MapPin,
  Calendar,
  Users,
  Wallet,
  Plane,
  BedDouble,
  Globe,
  ChevronDown,
} from 'lucide-react';
import type { AppView, SearchQueryParams } from '../types';
import type { BudgetTier } from '../utils/travelLogic';
import { PlaceAutocompleteInput } from './PlaceAutocompleteInput';

interface HomeViewProps {
  onStartPlanning: (params?: Partial<SearchQueryParams>) => void;
  onNavigate: (view: AppView) => void;
}

const HERO_IMAGE = '/src/assets/images/santorini_sunset_hero_1797576065157.jpg';

export function HomeView({ onStartPlanning, onNavigate }: HomeViewProps) {
  const [destination, setDestination] = useState('');
  const [travelDate, setTravelDate] = useState('2026-12-26');
  const [travellers, setTravellers] = useState(1);
  const [budgetTier, setBudgetTier] = useState<BudgetTier | 'any'>('any');
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!destination.trim()) {
      setValidationError('Please enter a destination (e.g. Goa, Nellore, Santorini, Bali).');
      return;
    }
    setValidationError(null);
    onStartPlanning({
      destination: destination.trim(),
      startDate: travelDate,
      travellers,
      budgetTier: budgetTier === 'any' ? 'mid' : budgetTier,
    });
  };

  const featureCards: Array<{
    title: string;
    description: string;
    icon: typeof Plane;
    target: AppView;
  }> = [
    {
      title: 'AI-Powered Planning',
      description: 'Get personalised trip plans with advanced AI agents.',
      icon: Plane,
      target: 'plan',
    },
    {
      title: 'Best Deals',
      description: 'Find the best flights and hotels within your budget.',
      icon: BedDouble,
      target: 'transport',
    },
    {
      title: 'Smart Itineraries',
      description: 'Explore day-wise plans tailored to you.',
      icon: MapPin,
      target: 'plan',
    },
    {
      title: 'Group Travel',
      description: 'Plan together, chat and share your trip.',
      icon: Users,
      target: 'groups',
    },
    {
      title: 'Real-Time Info',
      description: 'Get live updates and travel insights.',
      icon: Globe,
      target: 'explore',
    },
  ];

  return (
    <div className="relative min-h-[calc(100vh-76px)] w-full overflow-hidden">
      {/* Full-screen Santorini Greece sunset background with navy readability scrim */}
      <div className="pointer-events-none fixed inset-0 -z-10">
        <img
          src={HERO_IMAGE}
          alt="Santorini Greece sunset over Aegean Sea"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-center"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(100deg, rgba(8,13,32,0.92) 0%, rgba(8,13,32,0.68) 44%, rgba(8,13,32,0.22) 100%)',
          }}
        />
        <div
          className="absolute inset-x-0 bottom-0 h-[44%]"
          style={{
            background:
              'linear-gradient(to top, #080D20 0%, rgba(8,13,32,0.88) 45%, rgba(8,13,32,0) 100%)',
          }}
        />
      </div>

      {/* Subtle purple ambient wave graphics matching bottom corners */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 160"
        className="pointer-events-none absolute bottom-0 left-0 w-full opacity-40"
      >
        <path
          d="M0,120 C240,60 420,150 720,115 C1020,80 1220,145 1440,85"
          fill="none"
          stroke="#7138F5"
          strokeWidth="1.5"
        />
        <path
          d="M0,140 C280,95 480,155 780,130 C1060,105 1260,150 1440,110"
          fill="none"
          stroke="#B58AFF"
          strokeWidth="1"
        />
      </svg>

      <div className="relative mx-auto flex max-w-[1320px] flex-col justify-between px-5 pt-6 pb-10 md:px-10 md:pt-10">
        {/* Hero Section (Left Aligned matching reference) */}
        <section className="max-w-2xl">
          {/* Small badge */}
          <div className="inline-flex items-center gap-2 rounded-full border border-[#B58AFF]/35 bg-[#1B1542]/75 px-4 py-1.5 text-xs sm:text-sm font-medium text-[#C8B2FF] backdrop-blur-md">
            <Sparkles className="h-3.5 w-3.5 text-[#B58AFF]" />
            <span>Your AI Travel Companion</span>
          </div>

          {/* Main Heading + Subtle Flying Airplane */}
          <div className="relative mt-5">
            <h1 className="font-display text-4xl sm:text-6xl lg:text-[64px] font-extrabold leading-[1.06] tracking-tight text-white">
              Plan Smarter.
              <br />
              <span className="hero-gradient-text">Travel Better.</span>
            </h1>

            {/* Curved dotted flight arc + subtle flying airplane animation */}
            <div
              className="pointer-events-none hidden sm:block absolute -top-2 right-4 md:right-8"
              aria-hidden="true"
            >
              <svg width="210" height="105" viewBox="0 0 210 105" className="overflow-visible">
                <path
                  d="M 8 92 Q 95 72 176 22"
                  fill="none"
                  stroke="url(#planeArcGrad)"
                  strokeWidth="2"
                  strokeDasharray="4 4"
                />
                <defs>
                  <linearGradient id="planeArcGrad" x1="0%" y1="100%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#7138F5" stopOpacity="0.1" />
                    <stop offset="100%" stopColor="#B58AFF" stopOpacity="0.9" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="animate-airplane absolute right-1 top-1 text-[#C8B2FF] drop-shadow-[0_4px_12px_rgba(181,138,255,0.6)]">
                <Plane className="h-7 w-7 fill-[#C8B2FF]/20" />
              </div>
            </div>
          </div>

          <p className="mt-5 max-w-lg text-base sm:text-lg leading-relaxed text-slate-200/90">
            Let <strong className="font-semibold text-white">ELITE TRAVELLERS</strong> plan your
            dream trip with the power of Generative AI — flights, trains, buses, hotels,
            itineraries and more, all in one place.
          </p>

          <div className="mt-7">
            <button
              type="button"
              onClick={() => onStartPlanning({ destination: destination.trim() || undefined })}
              className="purple-gradient-btn inline-flex items-center gap-2.5 rounded-full px-7 py-3.5 text-base font-semibold text-white cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              <span>Start Planning</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>

        {/* Wide Floating Glassmorphism Travel Search Panel */}
        <section aria-label="Trip Quick Search" className="mt-10 md:mt-14">
          <form
            onSubmit={handleSearchSubmit}
            className="mx-auto max-w-[1060px] rounded-3xl lg:rounded-full glass-panel p-3 sm:px-5 sm:py-3 shadow-[0_24px_60px_rgba(0,0,0,0.45)]"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:flex lg:items-center lg:justify-between lg:gap-4">
              {/* 1. Where to? */}
              <div className="flex flex-1 items-center gap-3 px-2 py-1">
                <MapPin className="h-5 w-5 shrink-0 text-slate-300" />
                <div className="min-w-0 flex-1">
                  <label
                    htmlFor="hero-destination"
                    className="block text-xs font-semibold text-white"
                  >
                    Where to?
                  </label>
                  <PlaceAutocompleteInput
                    id="hero-destination"
                    value={destination}
                    onChange={(val) => {
                      setDestination(val);
                      if (validationError) setValidationError(null);
                    }}
                    placeholder="e.g. Goa, Bali, Santorini..."
                    className="text-slate-200 placeholder:text-slate-400"
                  />
                </div>
              </div>

              <div className="hidden lg:block h-9 w-px bg-white/15 shrink-0" />

              {/* 2. When? */}
              <div className="flex flex-1 items-center gap-3 px-2 py-1">
                <Calendar className="h-5 w-5 shrink-0 text-slate-300" />
                <div className="min-w-0 flex-1">
                  <label htmlFor="hero-when" className="block text-xs font-semibold text-white">
                    When?
                  </label>
                  <input
                    id="hero-when"
                    type="date"
                    value={travelDate}
                    onChange={(e) => setTravelDate(e.target.value)}
                    className="w-full bg-transparent text-xs sm:text-sm text-slate-300 focus:outline-none [color-scheme:dark]"
                  />
                </div>
              </div>

              <div className="hidden lg:block h-9 w-px bg-white/15 shrink-0" />

              {/* 3. Travellers */}
              <div className="flex flex-1 items-center gap-3 px-2 py-1">
                <Users className="h-5 w-5 shrink-0 text-slate-300" />
                <div className="min-w-0 flex-1">
                  <label
                    htmlFor="hero-travellers"
                    className="block text-xs font-semibold text-white"
                  >
                    Travellers
                  </label>
                  <div className="relative flex items-center">
                    <select
                      id="hero-travellers"
                      value={travellers}
                      onChange={(e) => setTravellers(Number(e.target.value))}
                      className="w-full appearance-none bg-transparent pr-5 text-xs sm:text-sm text-slate-300 focus:outline-none cursor-pointer"
                    >
                      <option value={1} className="bg-[#0D132E] text-white">
                        1 Traveller
                      </option>
                      <option value={2} className="bg-[#0D132E] text-white">
                        2 Travellers
                      </option>
                      <option value={3} className="bg-[#0D132E] text-white">
                        3 Travellers
                      </option>
                      <option value={4} className="bg-[#0D132E] text-white">
                        4 Travellers
                      </option>
                      <option value={6} className="bg-[#0D132E] text-white">
                        6 Travellers
                      </option>
                      <option value={8} className="bg-[#0D132E] text-white">
                        8+ Travellers
                      </option>
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-0 h-3.5 w-3.5 text-slate-400" />
                  </div>
                </div>
              </div>

              <div className="hidden lg:block h-9 w-px bg-white/15 shrink-0" />

              {/* 4. Budget */}
              <div className="flex flex-1 items-center gap-3 px-2 py-1">
                <Wallet className="h-5 w-5 shrink-0 text-slate-300" />
                <div className="min-w-0 flex-1">
                  <label htmlFor="hero-budget" className="block text-xs font-semibold text-white">
                    Budget
                  </label>
                  <div className="relative flex items-center">
                    <select
                      id="hero-budget"
                      value={budgetTier}
                      onChange={(e) => setBudgetTier(e.target.value as BudgetTier | 'any')}
                      className="w-full appearance-none bg-transparent pr-5 text-xs sm:text-sm text-slate-300 focus:outline-none cursor-pointer"
                    >
                      <option value="any" className="bg-[#0D132E] text-white">
                        Any Budget
                      </option>
                      <option value="low" className="bg-[#0D132E] text-white">
                        Low Budget (Student)
                      </option>
                      <option value="mid" className="bg-[#0D132E] text-white">
                        Mid-Range Comfort
                      </option>
                      <option value="luxury" className="bg-[#0D132E] text-white">
                        Luxury Premium
                      </option>
                      <option value="custom" className="bg-[#0D132E] text-white">
                        Custom Budget
                      </option>
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-0 h-3.5 w-3.5 text-slate-400" />
                  </div>
                </div>
              </div>

              {/* 5. Plan My Trip */}
              <button
                type="submit"
                className="purple-gradient-btn sm:col-span-2 lg:col-span-1 flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles className="h-4 w-4" />
                <span>Plan My Trip</span>
              </button>
            </div>
          </form>

          {validationError && (
            <p
              role="alert"
              className="mx-auto mt-2.5 max-w-md rounded-xl border border-rose-400/35 bg-rose-500/20 px-4 py-1.5 text-center text-xs font-medium text-rose-100 backdrop-blur-md"
            >
              {validationError}
            </p>
          )}
        </section>

        {/* Five Equally Sized Feature Cards */}
        <section
          aria-label="Platform Capabilities"
          className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5"
        >
          {featureCards.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.title}
                type="button"
                onClick={() => onNavigate(card.target)}
                className="glass-card flex flex-col items-center rounded-2xl px-4 py-6 text-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B58AFF]"
              >
                <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[#7138F5]/15 text-[#B58AFF] shadow-[0_0_24px_rgba(113,56,245,0.28)]">
                  <Icon className="h-6 w-6" />
                </div>
                <h2 className="font-display text-sm sm:text-[15px] font-semibold text-white">
                  {card.title}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-300/85">
                  {card.description}
                </p>
              </button>
            );
          })}
        </section>
      </div>
    </div>
  );
}
