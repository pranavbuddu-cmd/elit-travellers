import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectCurrencyAndRegion,
  formatCurrency,
  calculateBudgetBreakdown,
  optimizeBudgetWithinCap,
  buildOfficialBookingLinks,
} from './travelLogic';
import { searchCatalogPlaces } from './placesCatalog';

test('detectCurrencyAndRegion selects INR for Indian routes like Nellore to Goa', () => {
  const cfg = detectCurrencyAndRegion('Goa', 'Nellore');
  assert.equal(cfg.currency, 'INR');
  assert.equal(cfg.symbol, '₹');
  assert.equal(cfg.isIndiaTrip, true);
});

test('detectCurrencyAndRegion selects USD for international routes like Paris to Santorini', () => {
  const cfg = detectCurrencyAndRegion('Santorini', 'London');
  assert.equal(cfg.currency, 'USD');
  assert.equal(cfg.symbol, '$');
  assert.equal(cfg.isIndiaTrip, false);
});

test('formatCurrency formats INR using Indian numbering system', () => {
  assert.equal(formatCurrency(125000, 'INR'), '₹1,25,000');
  assert.equal(formatCurrency(2450, 'USD'), '$2,450');
});

test('calculateBudgetBreakdown computes all 6 categories accurately in INR', () => {
  const budget = calculateBudgetBreakdown({
    destination: 'Goa',
    origin: 'Nellore',
    travellers: 4,
    days: 4,
    tier: 'low',
  });
  assert.equal(budget.currency, 'INR');
  const sum =
    budget.categories.transportation +
    budget.categories.accommodation +
    budget.categories.food +
    budget.categories.activities +
    budget.categories.localTransport +
    budget.categories.additional;
  assert.equal(budget.totalCost, sum);
  assert.equal(budget.costPerPerson, Math.round(sum / 4));
  assert.equal(budget.dailyAverage, Math.round(sum / 4));
  assert.equal(budget.isWithinBudget, true);
});

test('optimizeBudgetWithinCap scales over-budget plans under the user cap', () => {
  const luxury = calculateBudgetBreakdown({
    destination: 'Goa',
    origin: 'Mumbai',
    travellers: 4,
    days: 5,
    tier: 'luxury',
  });
  const optimized = optimizeBudgetWithinCap(luxury, 40000);
  assert.equal(optimized.budgetCap, 40000);
  assert.ok(optimized.totalCost <= 40000);
  assert.equal(optimized.isWithinBudget, true);
});

test('buildOfficialBookingLinks includes IRCTC and RedBus official URLs', () => {
  const links = buildOfficialBookingLinks('Nellore', 'Goa', true);
  assert.ok(links.some((l) => l.provider === 'IRCTC' && l.url.includes('irctc.co.in')));
  assert.ok(links.some((l) => l.provider === 'RedBus' && l.url.includes('redbus.in')));
});

test('searchCatalogPlaces finds Indian and global destinations by query', () => {
  const nellore = searchCatalogPlaces('Nellore');
  assert.ok(nellore.some((p) => p.name === 'Nellore'));
  const santorini = searchCatalogPlaces('Santorini');
  assert.ok(santorini.some((p) => p.name === 'Santorini'));
});
