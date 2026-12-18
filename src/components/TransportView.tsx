import { useEffect, useState, type FormEvent } from 'react';
import {
  Plane,
  TrainFront,
  Bus,
  Car,
  BedDouble,
  ExternalLink,
  Search,
  Info,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { PlaceAutocompleteInput } from './PlaceAutocompleteInput';
import { buildOfficialBookingLinks, detectCurrencyAndRegion } from '../utils/travelLogic';

type TransportMode = 'flight' | 'train' | 'bus' | 'car';

interface TransportResult {
  mode: TransportMode;
  origin: string;
  destination: string;
  date: string;
  travellers: number;
  currency: 'INR' | 'USD';
  liveApiAvailable: boolean;
  statusMessage: string;
  liveFlights: Array<{
    airline?: { name?: string };
    flight?: { iata?: string };
    departure?: { airport?: string; scheduled?: string };
    arrival?: { airport?: string; scheduled?: string };
    flight_status?: string;
  }>;
  estimates: Array<{
    operator: string;
    route: string;
    timing?: string;
    duration?: string;
    classes?: string;
    estimatedRange: string;
    note: string;
  }>;
  officialLinks: Array<{
    provider: string;
    category: string;
    label: string;
    url: string;
    note: string;
  }>;
}

export function TransportView({
  initialOrigin = 'Nellore',
  initialDestination = 'Goa',
}: {
  initialOrigin?: string;
  initialDestination?: string;
}) {
  const [mode, setMode] = useState<TransportMode>('flight');
  const [origin, setOrigin] = useState(initialOrigin);
  const [destination, setDestination] = useState(initialDestination);
  const [date, setDate] = useState('2026-12-26');
  const [travellers, setTravellers] = useState(2);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TransportResult | null>(null);

  const currencyCfg = detectCurrencyAndRegion(destination, origin);
  const hotelLinks = buildOfficialBookingLinks(origin, destination, currencyCfg.isIndiaTrip).filter(
    (l) => l.category === 'hotel'
  );

  const runSearch = async (targetMode: TransportMode) => {
    if (!origin.trim() || !destination.trim()) {
      setError('Please enter both departure and arrival cities.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/transport/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ origin, destination, date, mode: targetMode, travellers }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Transport lookup failed.');
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch transport info.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void runSearch('flight');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runSearch(mode);
  };

  const modes: Array<{ id: TransportMode; label: string; icon: typeof Plane }> = [
    { id: 'flight', label: 'Flights', icon: Plane },
    { id: 'train', label: 'Trains (IRCTC)', icon: TrainFront },
    { id: 'bus', label: 'Buses (RedBus)', icon: Bus },
    { id: 'car', label: 'Car Rentals', icon: Car },
  ];

  return (
    <div className="mx-auto max-w-[1280px] px-5 py-8 md:px-10 text-white">
      <div className="mb-6">
        <h1 className="font-display text-3xl font-bold">
          Multimodal Transport & Official Booking Hub
        </h1>
        <p className="mt-1.5 text-sm text-slate-300">
          Compare Flights, Indian Railways (IRCTC), Buses (RedBus), Car Rentals, and Official
          Hotels with automatic{' '}
          <strong className="text-[#B58AFF]">
            {currencyCfg.currency} ({currencyCfg.symbol})
          </strong>{' '}
          estimates.
        </p>
      </div>

      {/* Mode Tabs */}
      <div className="mb-6 flex flex-wrap gap-2">
        {modes.map((m) => {
          const Icon = m.icon;
          const active = mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setMode(m.id);
                void runSearch(m.id);
              }}
              className={`flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-semibold transition-all cursor-pointer ${
                active
                  ? 'purple-gradient-btn text-white'
                  : 'border border-white/15 bg-[#0D132E]/85 text-slate-300 hover:border-[#B58AFF]/45 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{m.label}</span>
            </button>
          );
        })}
      </div>

      {/* Search Form */}
      <form
        onSubmit={handleSubmit}
        className="mb-8 grid grid-cols-1 gap-4 rounded-3xl border border-white/15 bg-[#0D132E]/90 p-5 sm:grid-cols-2 lg:grid-cols-5 items-end"
      >
        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-300">From City</label>
          <div className="rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5">
            <PlaceAutocompleteInput
              value={origin}
              onChange={(val) => setOrigin(val)}
              placeholder="e.g. Nellore, Delhi..."
              ariaLabel="Departure city"
              className="text-white placeholder:text-slate-400"
            />
          </div>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-300">To Destination</label>
          <div className="rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5">
            <PlaceAutocompleteInput
              value={destination}
              onChange={(val) => setDestination(val)}
              placeholder="e.g. Goa, Manali..."
              ariaLabel="Arrival destination"
              className="text-white placeholder:text-slate-400"
            />
          </div>
        </div>
        <div>
          <label htmlFor="transport-date" className="mb-1.5 block text-xs font-medium text-slate-300">
            Travel Date
          </label>
          <input
            id="transport-date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-sm text-white [color-scheme:dark] focus:border-[#B58AFF] focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="transport-pax" className="mb-1.5 block text-xs font-medium text-slate-300">
            Travellers
          </label>
          <input
            id="transport-pax"
            type="number"
            min={1}
            max={30}
            value={travellers}
            onChange={(e) => setTravellers(Math.max(1, Number(e.target.value) || 1))}
            className="w-full rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-sm font-mono-nums text-white focus:border-[#B58AFF] focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="purple-gradient-btn flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white cursor-pointer"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
          <span>Search Options</span>
        </button>
      </form>

      {error && (
        <div className="mb-6 rounded-2xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {/* Results & Honest Availability Notice */}
      {result && (
        <div className="space-y-6">
          <div className="flex items-start gap-3 rounded-2xl border border-sky-400/30 bg-sky-500/10 p-4 text-sm text-sky-100">
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-sky-300" />
            <div>
              <div className="font-semibold">
                {result.liveApiAvailable
                  ? 'Live Provider Feed Active'
                  : 'Estimated Fare Guide · Official Booking Required'}
              </div>
              <p className="mt-0.5 text-xs text-sky-200/85">{result.statusMessage}</p>
            </div>
          </div>

          {/* Live Flights if AviationStack returned real records */}
          {result.liveFlights.length > 0 && (
            <div className="rounded-3xl border border-white/15 bg-[#0D132E]/90 p-5">
              <h3 className="font-display text-lg font-bold mb-3">
                Live AviationStack Flight Telemetry
              </h3>
              <div className="grid gap-3 md:grid-cols-2">
                {result.liveFlights.map((f, i) => (
                  <div
                    key={i}
                    className="rounded-2xl border border-white/10 bg-white/5 p-4 text-sm"
                  >
                    <div className="font-semibold text-white">
                      {f.airline?.name || 'Airline'} ({f.flight?.iata || 'N/A'})
                    </div>
                    <div className="text-xs text-slate-300 mt-1">
                      {f.departure?.airport} → {f.arrival?.airport}
                    </div>
                    <div className="text-xs text-[#B58AFF] mt-1">
                      Status: {f.flight_status || 'Scheduled'}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Estimated Guide + Direct Official Links */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-3xl border border-white/15 bg-[#0D132E]/90 p-5">
              <h3 className="font-display text-lg font-bold mb-4">
                Estimated Cost & Options ({result.currency})
              </h3>
              <div className="space-y-3">
                {result.estimates.map((est, i) => (
                  <div
                    key={i}
                    className="rounded-2xl border border-white/10 bg-white/5 p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-white">{est.operator}</span>
                      <span className="rounded-lg bg-[#7138F5]/25 px-2.5 py-1 font-mono-nums text-xs font-semibold text-[#C8B2FF]">
                        {est.estimatedRange}
                      </span>
                    </div>
                    <div className="text-xs text-slate-300">
                      Route: {est.route} {est.timing ? `· ${est.timing}` : ''}
                    </div>
                    {est.classes && (
                      <div className="text-xs text-slate-300">Classes / Types: {est.classes}</div>
                    )}
                    {est.duration && (
                      <div className="text-xs text-slate-400">Typical Duration: {est.duration}</div>
                    )}
                    <p className="text-xs text-slate-400">{est.note}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-3xl border border-white/15 bg-[#0D132E]/90 p-5">
              <h3 className="font-display text-lg font-bold mb-4 flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-emerald-400" />
                <span>Official Booking Portals</span>
              </h3>
              <div className="space-y-3">
                {result.officialLinks.map((link) => (
                  <a
                    key={link.provider}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 p-4 transition-colors hover:border-[#B58AFF]/50 hover:bg-[#7138F5]/15"
                  >
                    <div>
                      <div className="font-semibold text-white">{link.label}</div>
                      <div className="mt-0.5 text-xs text-slate-400">{link.note}</div>
                    </div>
                    <ExternalLink className="h-4 w-4 shrink-0 text-[#B58AFF]" />
                  </a>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Official Hotels Section */}
      <div className="mt-8 rounded-3xl border border-white/15 bg-[#0D132E]/90 p-6">
        <h3 className="font-display text-xl font-bold flex items-center gap-2 mb-2">
          <BedDouble className="h-5 w-5 text-[#B58AFF]" />
          <span>Official Hotels & Stays in {destination || 'Your Destination'}</span>
        </h3>
        <p className="text-xs text-slate-400 mb-4">
          Verify live room availability, cancellation terms, and verified guest reviews directly on
          official booking platforms.
        </p>
        <div className="grid gap-3 md:grid-cols-3">
          {hotelLinks.map((h) => (
            <a
              key={h.provider}
              href={h.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 p-4 hover:border-[#B58AFF]/50 hover:bg-[#7138F5]/15"
            >
              <div>
                <div className="text-sm font-semibold text-white">{h.provider}</div>
                <div className="mt-1 text-xs text-slate-400">{h.note}</div>
              </div>
              <ExternalLink className="h-4 w-4 shrink-0 text-[#B58AFF]" />
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
