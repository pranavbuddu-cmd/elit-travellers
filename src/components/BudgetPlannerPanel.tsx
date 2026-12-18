import { RefreshCw, AlertTriangle, CheckCircle2, Wallet } from 'lucide-react';
import {
  formatCurrency,
  optimizeBudgetWithinCap,
  type BudgetBreakdown,
  type BudgetTier,
} from '../utils/travelLogic';

interface BudgetPlannerPanelProps {
  breakdown: BudgetBreakdown;
  onChangeTier: (tier: BudgetTier) => void;
  onChangeCustomCap: (cap: number) => void;
  onRegenerateWithinBudget: (optimized: BudgetBreakdown) => void;
}

const CATEGORY_META: Array<{
  key: keyof BudgetBreakdown['categories'];
  label: string;
  color: string;
}> = [
  { key: 'transportation', label: 'Transportation (Flights / Train / Bus / Car)', color: '#7138F5' },
  { key: 'accommodation', label: 'Accommodation (Hotels / Hostels / Stays)', color: '#9D6BFF' },
  { key: 'food', label: 'Food & Dining', color: '#38BDF8' },
  { key: 'activities', label: 'Activities & Entry Tickets', color: '#F59E0B' },
  { key: 'localTransport', label: 'Local Transport (Cabs / Scooters / Metro)', color: '#10B981' },
  { key: 'additional', label: 'Additional & Emergency Buffer', color: '#EC4899' },
];

export function BudgetPlannerPanel({
  breakdown,
  onChangeTier,
  onChangeCustomCap,
  onRegenerateWithinBudget,
}: BudgetPlannerPanelProps) {
  const total = Math.max(1, breakdown.totalCost);

  // Build SVG conic gradient string for clean donut breakdown chart
  let cumulativePct = 0;
  const stops = CATEGORY_META.map((cat) => {
    const val = breakdown.categories[cat.key];
    const pct = (val / total) * 100;
    const start = cumulativePct;
    cumulativePct += pct;
    return `${cat.color} ${start.toFixed(1)}% ${cumulativePct.toFixed(1)}%`;
  });

  return (
    <div className="rounded-3xl border border-white/15 bg-[#0D132E]/90 p-5 sm:p-6 text-white shadow-xl">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h3 className="font-display text-lg font-bold flex items-center gap-2">
            <Wallet className="h-5 w-5 text-[#B58AFF]" />
            <span>Smart Budget Planner ({breakdown.currency})</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            {breakdown.travellers} traveller{breakdown.travellers > 1 ? 's' : ''} · {breakdown.days}{' '}
            days · Automatic {breakdown.currency === 'INR' ? 'Indian Rupee (₹)' : 'USD ($)'} mode
          </p>
        </div>

        {/* Tier Selector */}
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-white/5 p-1 border border-white/10">
          {(['low', 'mid', 'luxury', 'custom'] as BudgetTier[]).map((tier) => (
            <button
              key={tier}
              type="button"
              onClick={() => onChangeTier(tier)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition-colors cursor-pointer ${
                breakdown.tier === tier
                  ? 'bg-[#7138F5] text-white'
                  : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              {tier === 'low'
                ? 'Low Budget'
                : tier === 'mid'
                ? 'Mid-Range'
                : tier === 'luxury'
                ? 'Luxury'
                : 'Custom'}
            </button>
          ))}
        </div>
      </div>

      {/* Custom Cap Input */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
        <label htmlFor="custom-budget-cap" className="text-xs font-medium text-slate-300">
          Your Target Total Budget Cap ({breakdown.symbol}):
        </label>
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-[#B58AFF]">{breakdown.symbol}</span>
          <input
            id="custom-budget-cap"
            type="number"
            min={500}
            step={500}
            value={breakdown.budgetCap}
            onChange={(e) => onChangeCustomCap(Number(e.target.value) || 0)}
            className="w-32 rounded-lg border border-white/15 bg-[#080D20] px-3 py-1.5 text-sm font-mono-nums text-white focus:border-[#B58AFF] focus:outline-none"
          />
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
          <div className="text-xs text-slate-400">Total Estimated</div>
          <div className="mt-1 font-mono-nums text-lg font-bold text-white">
            {formatCurrency(breakdown.totalCost, breakdown.currency)}
          </div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
          <div className="text-xs text-slate-400">Per Person</div>
          <div className="mt-1 font-mono-nums text-lg font-bold text-[#B58AFF]">
            {formatCurrency(breakdown.costPerPerson, breakdown.currency)}
          </div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
          <div className="text-xs text-slate-400">Daily Average</div>
          <div className="mt-1 font-mono-nums text-lg font-bold text-sky-300">
            {formatCurrency(breakdown.dailyAverage, breakdown.currency)}
          </div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
          <div className="text-xs text-slate-400">Remaining Budget</div>
          <div
            className={`mt-1 font-mono-nums text-lg font-bold ${
              breakdown.remainingBudget >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {breakdown.remainingBudget >= 0
              ? formatCurrency(breakdown.remainingBudget, breakdown.currency)
              : `-${formatCurrency(Math.abs(breakdown.remainingBudget), breakdown.currency)}`}
          </div>
        </div>
      </div>

      {/* Over Budget Alert + Regenerate Action */}
      {!breakdown.isWithinBudget ? (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/35 bg-amber-500/15 px-4 py-3 text-xs text-amber-100">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300" />
            <span>
              Estimated plan exceeds your {formatCurrency(breakdown.budgetCap, breakdown.currency)}{' '}
              budget cap. Rebalance stays & transit to fit within budget.
            </span>
          </div>
          <button
            type="button"
            onClick={() =>
              onRegenerateWithinBudget(optimizeBudgetWithinCap(breakdown, breakdown.budgetCap))
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-300 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Fit Within Budget</span>
          </button>
        </div>
      ) : (
        <div className="mb-5 flex items-center gap-2 rounded-2xl border border-emerald-400/25 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>
            Plan stays comfortably within your {formatCurrency(breakdown.budgetCap, breakdown.currency)}{' '}
            budget range.
          </span>
        </div>
      )}

      {/* Donut Chart + 6-Category Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-[180px_1fr] gap-6 items-center">
        <div className="flex flex-col items-center justify-center">
          <div
            className="relative h-40 w-40 rounded-full flex items-center justify-center shadow-inner"
            style={{ background: `conic-gradient(${stops.join(', ')})` }}
            aria-label="Budget breakdown donut chart"
          >
            <div className="h-24 w-24 rounded-full bg-[#0D132E] flex flex-col items-center justify-center text-center px-2">
              <span className="text-[10px] uppercase tracking-wider text-slate-400">Total</span>
              <span className="font-mono-nums text-xs font-bold text-white">
                {formatCurrency(breakdown.totalCost, breakdown.currency)}
              </span>
            </div>
          </div>
        </div>

        <div className="space-y-2.5">
          {CATEGORY_META.map((cat) => {
            const val = breakdown.categories[cat.key];
            const pct = Math.round((val / total) * 100);
            return (
              <div key={cat.key}>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="flex items-center gap-2 text-slate-200">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: cat.color }}
                    />
                    {cat.label}
                  </span>
                  <span className="font-mono-nums font-semibold text-white">
                    {formatCurrency(val, breakdown.currency)} ({pct}%)
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${pct}%`, backgroundColor: cat.color }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
