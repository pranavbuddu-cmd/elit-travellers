import { useState, useEffect, type FormEvent } from 'react';
import {
  Sparkles,
  Bot,
  Calendar,
  MapPin,
  Users,
  BookmarkCheck,
  Loader2,
  CheckCircle2,
  Map as MapIcon,
  TrainFront,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type { AppView, GeneratedTripPlan, SearchQueryParams, SavedTrip } from '../types';
import {
  calculateBudgetBreakdown,
  detectCurrencyAndRegion,
  formatCurrency,
  type BudgetBreakdown,
  type BudgetTier,
} from '../utils/travelLogic';
import { PlaceAutocompleteInput } from './PlaceAutocompleteInput';
import { BudgetPlannerPanel } from './BudgetPlannerPanel';
import { TravelChatbot } from './TravelChatbot';

interface PlanTripViewProps {
  initialQuery: Partial<SearchQueryParams>;
  activeTripPlan: GeneratedTripPlan | null;
  onPlanGenerated: (plan: GeneratedTripPlan, query: SearchQueryParams) => void;
  onNavigate: (view: AppView) => void;
  onSaveTrip: (trip: Partial<SavedTrip>) => Promise<void>;
  onOpenTransport: (origin: string, destination: string) => void;
}

export function PlanTripView({
  initialQuery,
  activeTripPlan,
  onPlanGenerated,
  onNavigate,
  onSaveTrip,
  onOpenTransport,
}: PlanTripViewProps) {
  const [origin, setOrigin] = useState(initialQuery.origin || 'Nellore');
  const [destination, setDestination] = useState(initialQuery.destination || 'Goa');
  const [startDate, setStartDate] = useState(initialQuery.startDate || '2026-12-26');
  const [days, setDays] = useState(initialQuery.days || 4);
  const [travellers, setTravellers] = useState(initialQuery.travellers || 4);
  const [budgetTier, setBudgetTier] = useState<BudgetTier>(initialQuery.budgetTier || 'mid');
  const [customBudgetCap, setCustomBudgetCap] = useState<number>(
    initialQuery.customBudgetCap || 0
  );
  const [preferences, setPreferences] = useState(
    initialQuery.preferences || 'Beaches, heritage forts, local street food, and budget-friendly stays'
  );

  const [plan, setPlan] = useState<GeneratedTripPlan | null>(activeTripPlan);
  const [breakdown, setBreakdown] = useState<BudgetBreakdown>(() =>
    calculateBudgetBreakdown({
      origin: initialQuery.origin || 'Nellore',
      destination: initialQuery.destination || 'Goa',
      travellers: initialQuery.travellers || 4,
      days: initialQuery.days || 4,
      tier: initialQuery.budgetTier || 'mid',
      customBudgetCap: initialQuery.customBudgetCap,
    })
  );

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showAgents, setShowAgents] = useState(true);

  useEffect(() => {
    setBreakdown(
      calculateBudgetBreakdown({
        origin,
        destination: destination || 'Goa',
        travellers,
        days,
        tier: budgetTier,
        customBudgetCap: customBudgetCap > 0 ? customBudgetCap : undefined,
      })
    );
  }, [origin, destination, travellers, days, budgetTier, customBudgetCap]);

  useEffect(() => {
    if (activeTripPlan) {
      setPlan(activeTripPlan);
    }
  }, [activeTripPlan]);

  const currencyCfg = detectCurrencyAndRegion(destination, origin);

  const handleGenerate = async (e?: FormEvent, overrideCap?: number) => {
    if (e) e.preventDefault();
    if (!destination.trim()) {
      setError('Please enter a destination first.');
      return;
    }
    setError(null);
    setLoading(true);
    setSavedNotice(false);

    try {
      const capToUse = overrideCap || (customBudgetCap > 0 ? customBudgetCap : breakdown.budgetCap);
      const res = await fetch('/api/ai/plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          origin,
          destination,
          startDate,
          days,
          travellers,
          budgetTier,
          customBudgetCap: capToUse,
          preferences,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate trip plan.');
      }
      setPlan(data.plan);
      if (data.plan?.budget) {
        setBreakdown(data.plan.budget);
      }
      onPlanGenerated(data.plan, {
        origin,
        destination,
        startDate,
        endDate: '',
        days,
        travellers,
        budgetTier,
        customBudgetCap: capToUse,
        preferences,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate AI trip plan.');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaveTrip({
        title: `${origin ? `${origin} to ` : ''}${destination} (${days}D)`,
        origin,
        destination,
        startDate,
        days,
        travellers,
        budgetTier,
        budgetCap: breakdown.budgetCap,
        currency: breakdown.currency,
        planData: plan || { summary: `${days}-day trip to ${destination}`, budget: breakdown },
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 3000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1320px] px-5 py-8 md:px-10 text-white space-y-8">
      {/* Header & Multi-Agent Trip Builder Form */}
      <div className="rounded-3xl border border-white/15 bg-[#0D132E]/90 p-6 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#B58AFF]/35 bg-[#7138F5]/15 px-3 py-1 text-xs font-medium text-[#C8B2FF]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>11-Agent AI Travel Orchestrator</span>
            </div>
            <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold">
              Plan Your Journey ({currencyCfg.currency} · {currencyCfg.symbol})
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onOpenTransport(origin, destination)}
              className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 cursor-pointer"
            >
              <TrainFront className="h-4 w-4 text-[#B58AFF]" />
              <span>Compare Flights / Trains / Buses</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('explore')}
              className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 cursor-pointer"
            >
              <MapIcon className="h-4 w-4 text-[#B58AFF]" />
              <span>Open Satellite Map</span>
            </button>
          </div>
        </div>

        <form onSubmit={(e) => void handleGenerate(e)} className="grid gap-4 md:grid-cols-6">
          <div className="md:col-span-2">
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Origin City (Optional)
            </label>
            <div className="rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5">
              <PlaceAutocompleteInput
                value={origin}
                onChange={(val) => setOrigin(val)}
                placeholder="e.g. Nellore, Hyderabad, Delhi..."
                ariaLabel="Origin city"
                className="text-white placeholder:text-slate-400"
              />
            </div>
          </div>

          <div className="md:col-span-2">
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Destination (Every India & Global Place)
            </label>
            <div className="rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5">
              <PlaceAutocompleteInput
                value={destination}
                onChange={(val) => setDestination(val)}
                placeholder="e.g. Goa, Manali, Santorini..."
                ariaLabel="Destination city"
                className="text-white placeholder:text-slate-400"
              />
            </div>
          </div>

          <div>
            <label htmlFor="plan-date" className="mb-1.5 block text-xs font-medium text-slate-300">
              Start Date
            </label>
            <div className="relative">
              <Calendar className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input
                id="plan-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-white/5 py-2.5 pl-9 pr-3 text-sm text-white [color-scheme:dark] focus:border-[#B58AFF] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="plan-days" className="mb-1.5 block text-xs font-medium text-slate-300">
                Days
              </label>
              <input
                id="plan-days"
                type="number"
                min={1}
                max={30}
                value={days}
                onChange={(e) => setDays(Math.max(1, Number(e.target.value) || 1))}
                className="w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-sm font-mono-nums text-white focus:border-[#B58AFF] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="plan-pax" className="mb-1.5 block text-xs font-medium text-slate-300">
                Travellers
              </label>
              <div className="relative">
                <Users className="pointer-events-none absolute left-2.5 top-3 h-3.5 w-3.5 text-slate-400" />
                <input
                  id="plan-pax"
                  type="number"
                  min={1}
                  max={30}
                  value={travellers}
                  onChange={(e) => setTravellers(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full rounded-xl border border-white/15 bg-white/5 py-2.5 pl-8 pr-2 text-sm font-mono-nums text-white focus:border-[#B58AFF] focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="md:col-span-4">
            <label htmlFor="plan-prefs" className="mb-1.5 block text-xs font-medium text-slate-300">
              Preferences, Interests & Special Requests
            </label>
            <input
              id="plan-prefs"
              type="text"
              value={preferences}
              onChange={(e) => setPreferences(e.target.value)}
              placeholder="e.g. Beaches, vegetarian street food, scenic train ride, bike rental..."
              className="w-full rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm text-white placeholder:text-slate-400 focus:border-[#B58AFF] focus:outline-none"
            />
          </div>

          <div className="md:col-span-2 flex items-end gap-2">
            <button
              type="submit"
              disabled={loading}
              className="purple-gradient-btn flex-1 flex items-center justify-center gap-2 rounded-xl py-2.5 px-5 text-sm font-semibold text-white cursor-pointer disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Agents Planning...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>Generate AI Itinerary</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={saving}
              className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/10 cursor-pointer"
            >
              <BookmarkCheck className="h-4 w-4 text-[#B58AFF]" />
              <span>{savedNotice ? 'Saved' : 'Save'}</span>
            </button>
          </div>
        </form>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-sm text-rose-200">
            {error}
          </div>
        )}
      </div>

      {/* Main Split: Itinerary & Agents on Left, Chatbot + Budget on Right */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-7 space-y-6">
          {/* Generated Itinerary or Ready Prompt */}
          {plan ? (
            <div className="space-y-6">
              <div className="rounded-3xl border border-white/15 bg-[#0D132E]/90 p-6">
                <h2 className="font-display text-xl font-bold text-white">
                  AI Travel Recommendation Summary
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-200">{plan.summary}</p>

                {plan.highlights?.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {plan.highlights.map((h) => (
                      <span
                        key={h}
                        className="rounded-xl border border-[#B58AFF]/30 bg-[#7138F5]/15 px-3 py-1 text-xs font-medium text-[#D6C4FF]"
                      >
                        {h}
                      </span>
                    ))}
                  </div>
                )}

                {plan.transportRecommendation && (
                  <div className="mt-5 grid gap-3 sm:grid-cols-2 rounded-2xl border border-white/10 bg-white/5 p-4 text-xs">
                    <div>
                      <span className="font-semibold text-[#B58AFF]">Best Mode: </span>
                      <span className="text-white">{plan.transportRecommendation.bestMode}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-[#B58AFF]">Flights: </span>
                      <span className="text-slate-300">
                        {plan.transportRecommendation.flightAdvice}
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-[#B58AFF]">Trains (IRCTC): </span>
                      <span className="text-slate-300">
                        {plan.transportRecommendation.trainAdvice}
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-[#B58AFF]">Buses & Cars: </span>
                      <span className="text-slate-300">
                        {plan.transportRecommendation.busAdvice} ·{' '}
                        {plan.transportRecommendation.carAdvice}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Day-by-Day Itinerary */}
              <div className="space-y-4">
                <h3 className="font-display text-xl font-bold">Day-by-Day Smart Itinerary</h3>
                {plan.days?.map((day) => (
                  <div
                    key={day.day}
                    className="rounded-3xl border border-white/15 bg-[#0D132E]/90 p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                      <div>
                        <span className="text-xs font-semibold uppercase tracking-wider text-[#B58AFF]">
                          Day {day.day}
                        </span>
                        <h4 className="font-display text-lg font-bold text-white">{day.title}</h4>
                      </div>
                      <span className="rounded-xl border border-white/15 bg-white/5 px-3 py-1 font-mono-nums text-xs font-semibold text-emerald-300">
                        Est. {formatCurrency(day.estimatedDayCost, plan.currency || breakdown.currency)}
                      </span>
                    </div>
                    <div className="space-y-3">
                      {day.stops?.map((stop, idx) => (
                        <div
                          key={`${day.day}-${idx}`}
                          className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 p-3.5"
                        >
                          <span className="rounded-lg bg-[#7138F5]/25 px-2.5 py-1 font-mono-nums text-xs font-semibold text-[#C8B2FF] shrink-0">
                            {stop.time}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-sm text-white">{stop.title}</span>
                              <span className="text-xs text-slate-400">· {stop.category}</span>
                            </div>
                            <p className="mt-1 text-xs text-slate-300">{stop.note}</p>
                          </div>
                          <MapPin className="h-4 w-4 shrink-0 text-[#B58AFF]" />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {/* 11-Agent Coordination Trace */}
              {plan.agentTrace?.length > 0 && (
                <div className="rounded-3xl border border-white/15 bg-[#0D132E]/90 p-5">
                  <button
                    type="button"
                    onClick={() => setShowAgents((s) => !s)}
                    className="flex w-full items-center justify-between text-left cursor-pointer"
                  >
                    <span className="font-display text-base font-bold flex items-center gap-2">
                      <Bot className="h-5 w-5 text-[#B58AFF]" />
                      <span>11-Agent Multi-Agent Workflow Trace</span>
                    </span>
                    {showAgents ? (
                      <ChevronUp className="h-4 w-4 text-slate-400" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-slate-400" />
                    )}
                  </button>
                  {showAgents && (
                    <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                      {plan.agentTrace.map((item) => (
                        <div
                          key={item.agent}
                          className="rounded-2xl border border-white/10 bg-white/5 p-3 text-xs"
                        >
                          <div className="flex items-center justify-between font-semibold text-white">
                            <span>{item.agent}</span>
                            <span className="inline-flex items-center gap-1 text-emerald-400">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {item.status}
                            </span>
                          </div>
                          <p className="mt-1 text-slate-400">{item.note}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-3xl border border-dashed border-white/20 bg-[#0D132E]/60 p-8 text-center">
              <Sparkles className="mx-auto h-10 w-10 text-[#B58AFF]" />
              <h2 className="mt-3 font-display text-xl font-bold">
                Ready to Orchestrate Your Trip
              </h2>
              <p className="mt-2 max-w-md mx-auto text-sm text-slate-300">
                Click <strong>Generate AI Itinerary</strong> above to coordinate our 11 specialized
                travel agents — or chat directly with the AI Travel Concierge on the right.
              </p>
            </div>
          )}

          {/* Smart Budget Planner */}
          <BudgetPlannerPanel
            breakdown={breakdown}
            onChangeTier={(tier) => setBudgetTier(tier)}
            onChangeCustomCap={(cap) => {
              setBudgetTier('custom');
              setCustomBudgetCap(cap);
            }}
            onRegenerateWithinBudget={(optimized) => {
              setBreakdown(optimized);
              setCustomBudgetCap(optimized.budgetCap);
              void handleGenerate(undefined, optimized.budgetCap);
            }}
          />
        </div>

        {/* Right Column: Context-Aware AI Travel Chatbot */}
        <div className="lg:col-span-5 lg:sticky lg:top-6">
          <TravelChatbot
            threadId={`trip-${origin}-${destination}`.toLowerCase().replace(/\s+/g, '-')}
            tripContext={{
              origin,
              destination,
              days,
              travellers,
              budgetTier,
              currency: currencyCfg.currency,
            }}
          />
        </div>
      </div>
    </div>
  );
}
