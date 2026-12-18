import { PLACES_CATALOG } from './placesCatalog';

export type BudgetTier = 'low' | 'mid' | 'luxury' | 'custom';

export interface CurrencyConfig {
  currency: 'INR' | 'USD';
  symbol: '₹' | '$';
  locale: 'en-IN' | 'en-US';
  isIndiaTrip: boolean;
}

export interface BudgetBreakdown {
  currency: 'INR' | 'USD';
  symbol: '₹' | '$';
  tier: BudgetTier;
  travellers: number;
  days: number;
  budgetCap: number;
  categories: {
    transportation: number;
    accommodation: number;
    food: number;
    activities: number;
    localTransport: number;
    additional: number;
  };
  totalCost: number;
  costPerPerson: number;
  dailyAverage: number;
  remainingBudget: number;
  isWithinBudget: boolean;
}

export interface OfficialBookingLink {
  provider: string;
  category: 'flight' | 'train' | 'bus' | 'car' | 'hotel';
  label: string;
  url: string;
  note: string;
}

const INDIAN_KEYWORDS = new Set([
  'india', 'nellore', 'goa', 'tirupati', 'hyderabad', 'bengaluru', 'bangalore',
  'mumbai', 'delhi', 'new delhi', 'chennai', 'kolkata', 'jaipur', 'udaipur',
  'jodhpur', 'jaisalmer', 'kochi', 'cochin', 'munnar', 'alleppey', 'alappuzha',
  'wayanad', 'ooty', 'kodaikanal', 'madurai', 'rameswaram', 'pondicherry',
  'puducherry', 'coorg', 'kodagu', 'hampi', 'gokarna', 'mysuru', 'mysore',
  'pune', 'lonavala', 'mahabaleshwar', 'ahmedabad', 'kutch', 'indore',
  'khajuraho', 'agra', 'varanasi', 'ayodhya', 'rishikesh', 'nainital',
  'mussoorie', 'manali', 'shimla', 'kasol', 'kheerganga', 'dharamshala',
  'mcleod ganj', 'ladakh', 'leh', 'srinagar', 'kashmir', 'gulmarg',
  'amritsar', 'darjeeling', 'gangtok', 'shillong', 'cherrapunji', 'andaman',
  'havelock', 'lakshadweep', 'puri', 'konark', 'guwahati', 'kaziranga',
  'visakhapatnam', 'vizag', 'vijayawada', 'warangal', 'guntur', 'rajahmundry',
  'kurnool', 'kadapa', 'tiruchirappalli', 'coimbatore', 'mangalore', 'hubli',
  'nashik', 'nagpur', 'surat', 'vadodara', 'rajkot', 'bhopal', 'patna',
  'ranchi', 'bhubaneswar', 'chandigarh', 'dehradun', 'haridwar', 'spiti',
  'udaipur', 'pushkar', 'mount abu', 'kerala', 'rajasthan', 'himachal',
  'uttarakhand', 'sikkim', 'meghalaya', 'assam', 'maharashtra', 'karnataka',
  'tamil nadu', 'andhra pradesh', 'telangana', 'kanyakumari'
]);

export function detectCurrencyAndRegion(destination: string, origin = ''): CurrencyConfig {
  const combined = `${origin} ${destination}`.toLowerCase().trim();
  const catalogMatch = PLACES_CATALOG.find(
    (p) =>
      destination.toLowerCase().includes(p.name.toLowerCase()) ||
      (origin && origin.toLowerCase().includes(p.name.toLowerCase()))
  );

  let isIndiaTrip = false;
  if (catalogMatch?.isIndia) {
    isIndiaTrip = true;
  } else {
    for (const kw of INDIAN_KEYWORDS) {
      if (combined.includes(kw)) {
        isIndiaTrip = true;
        break;
      }
    }
  }

  // If destination is explicitly international while origin is also specified, prefer INR if user is travelling from India or inside India
  if (isIndiaTrip) {
    return { currency: 'INR', symbol: '₹', locale: 'en-IN', isIndiaTrip: true };
  }
  return { currency: 'USD', symbol: '$', locale: 'en-US', isIndiaTrip: false };
}

export function formatCurrency(amount: number, currency: 'INR' | 'USD'): string {
  const rounded = Math.round(amount);
  if (currency === 'INR') {
    return `₹${new Intl.NumberFormat('en-IN').format(rounded)}`;
  }
  return `$${new Intl.NumberFormat('en-US').format(rounded)}`;
}

export function getTierBasePerPersonDay(tier: BudgetTier, currency: 'INR' | 'USD'): number {
  if (currency === 'INR') {
    switch (tier) {
      case 'low':
        return 1900;
      case 'mid':
        return 4200;
      case 'luxury':
        return 12500;
      case 'custom':
      default:
        return 3800;
    }
  }
  switch (tier) {
    case 'low':
      return 65;
    case 'mid':
      return 165;
    case 'luxury':
      return 480;
    case 'custom':
    default:
      return 150;
  }
}

export function calculateBudgetBreakdown(params: {
  destination: string;
  origin?: string;
  travellers: number;
  days: number;
  tier: BudgetTier;
  customBudgetCap?: number;
}): BudgetBreakdown {
  const travellers = Math.max(1, Math.min(50, Math.round(params.travellers || 1)));
  const days = Math.max(1, Math.min(60, Math.round(params.days || 3)));
  const config = detectCurrencyAndRegion(params.destination, params.origin || '');
  const perPersonDay = getTierBasePerPersonDay(params.tier, config.currency);

  const defaultCap =
    params.customBudgetCap && params.customBudgetCap > 0
      ? Math.round(params.customBudgetCap)
      : Math.round(perPersonDay * travellers * days);

  // Split allocations realistically by tier
  const weights =
    params.tier === 'low'
      ? { transportation: 0.24, accommodation: 0.26, food: 0.22, activities: 0.12, localTransport: 0.10, additional: 0.06 }
      : params.tier === 'luxury'
      ? { transportation: 0.28, accommodation: 0.36, food: 0.16, activities: 0.11, localTransport: 0.05, additional: 0.04 }
      : { transportation: 0.25, accommodation: 0.32, food: 0.18, activities: 0.13, localTransport: 0.07, additional: 0.05 };

  const estimatedBase = perPersonDay * travellers * days;
  const targetBasis = params.tier === 'custom' ? Math.min(estimatedBase, defaultCap) : estimatedBase;

  const categories = {
    transportation: Math.round(targetBasis * weights.transportation),
    accommodation: Math.round(targetBasis * weights.accommodation),
    food: Math.round(targetBasis * weights.food),
    activities: Math.round(targetBasis * weights.activities),
    localTransport: Math.round(targetBasis * weights.localTransport),
    additional: Math.round(targetBasis * weights.additional),
  };

  const totalCost =
    categories.transportation +
    categories.accommodation +
    categories.food +
    categories.activities +
    categories.localTransport +
    categories.additional;

  return {
    currency: config.currency,
    symbol: config.symbol,
    tier: params.tier,
    travellers,
    days,
    budgetCap: defaultCap,
    categories,
    totalCost,
    costPerPerson: Math.round(totalCost / travellers),
    dailyAverage: Math.round(totalCost / days),
    remainingBudget: defaultCap - totalCost,
    isWithinBudget: totalCost <= defaultCap,
  };
}

export function optimizeBudgetWithinCap(breakdown: BudgetBreakdown, targetCap: number): BudgetBreakdown {
  const safeCap = Math.max(100, Math.round(targetCap));
  if (breakdown.totalCost <= safeCap) {
    return {
      ...breakdown,
      budgetCap: safeCap,
      remainingBudget: safeCap - breakdown.totalCost,
      isWithinBudget: true,
    };
  }
  const ratio = (safeCap * 0.96) / Math.max(1, breakdown.totalCost);
  const categories = {
    transportation: Math.round(breakdown.categories.transportation * ratio),
    accommodation: Math.round(breakdown.categories.accommodation * ratio),
    food: Math.round(breakdown.categories.food * ratio),
    activities: Math.round(breakdown.categories.activities * ratio),
    localTransport: Math.round(breakdown.categories.localTransport * ratio),
    additional: Math.round(breakdown.categories.additional * ratio),
  };
  const totalCost =
    categories.transportation +
    categories.accommodation +
    categories.food +
    categories.activities +
    categories.localTransport +
    categories.additional;

  return {
    ...breakdown,
    budgetCap: safeCap,
    categories,
    totalCost,
    costPerPerson: Math.round(totalCost / breakdown.travellers),
    dailyAverage: Math.round(totalCost / breakdown.days),
    remainingBudget: safeCap - totalCost,
    isWithinBudget: totalCost <= safeCap,
  };
}

export function buildOfficialBookingLinks(
  origin: string,
  destination: string,
  isIndiaTrip: boolean
): OfficialBookingLink[] {
  const o = encodeURIComponent(origin || 'India');
  const d = encodeURIComponent(destination || 'Goa');

  const links: OfficialBookingLink[] = [
    {
      provider: 'Google Flights',
      category: 'flight',
      label: `Search Flights (${origin || 'Origin'} → ${destination})`,
      url: `https://www.google.com/travel/flights?q=Flights+from+${o}+to+${d}`,
      note: 'Compare live airline fares and schedules directly on Google Flights.',
    },
    {
      provider: isIndiaTrip ? 'IndiGo' : 'Skyscanner',
      category: 'flight',
      label: isIndiaTrip ? 'Book on IndiGo Official' : 'Compare on Skyscanner',
      url: isIndiaTrip ? 'https://www.goindigo.in/' : 'https://www.skyscanner.net/',
      note: isIndiaTrip ? 'Official IndiGo airline booking portal.' : 'Global airline comparison.',
    },
    {
      provider: isIndiaTrip ? 'Air India' : 'Kayak',
      category: 'flight',
      label: isIndiaTrip ? 'Book on Air India Official' : 'Check Kayak Flights',
      url: isIndiaTrip ? 'https://www.airindia.com/' : 'https://www.kayak.com/flights',
      note: isIndiaTrip ? 'Official Air India carrier website.' : 'International carrier fares.',
    },
    {
      provider: 'IRCTC',
      category: 'train',
      label: 'Book Trains on IRCTC Official',
      url: 'https://www.irctc.co.in/nget/train-search',
      note: 'Official Indian Railways reservation & live PNR/seat availability portal.',
    },
    {
      provider: 'ConfirmTkt / RailYatri',
      category: 'train',
      label: `Check Train Schedules (${origin || 'Origin'} → ${destination})`,
      url: `https://www.railyatri.in/trains-between-stations`,
      note: 'Official timetable and station route lookup.',
    },
    {
      provider: 'RedBus',
      category: 'bus',
      label: 'Book Buses on RedBus Official',
      url: 'https://www.redbus.in/',
      note: 'Official RedBus portal for AC Sleeper, Seater, Volvo, and RTC buses.',
    },
    {
      provider: 'AbhiBus',
      category: 'bus',
      label: 'Compare Bus Operators on AbhiBus',
      url: 'https://www.abhibus.com/',
      note: 'Intercity private & state-transport bus bookings across India.',
    },
    {
      provider: 'Zoomcar',
      category: 'car',
      label: 'Self-Drive Rentals on Zoomcar',
      url: 'https://www.zoomcar.com/',
      note: 'Hatchbacks, sedans, and SUVs with flexible pickup/drop-off.',
    },
    {
      provider: 'Savaari Car Rentals',
      category: 'car',
      label: 'Outstation Cabs on Savaari',
      url: 'https://www.savaari.com/',
      note: 'Chauffeur-driven intercity cabs & airport transfers.',
    },
    {
      provider: 'Google Hotels',
      category: 'hotel',
      label: `Compare Official Hotel Rates in ${destination}`,
      url: `https://www.google.com/travel/hotels?q=Hotels+in+${d}`,
      note: 'Direct hotel websites & verified OTA rates.',
    },
    {
      provider: 'Booking.com',
      category: 'hotel',
      label: `Browse Stays in ${destination} on Booking.com`,
      url: `https://www.booking.com/searchresults.html?ss=${d}`,
      note: 'Verified hotels, resorts, and apartments.',
    },
    {
      provider: isIndiaTrip ? 'MakeMyTrip Hotels' : 'Hostelworld',
      category: 'hotel',
      label: isIndiaTrip ? 'Search Hotels & Homestays on MakeMyTrip' : 'Budget Hostels on Hostelworld',
      url: isIndiaTrip ? 'https://www.makemytrip.com/hotels/' : `https://www.hostelworld.com/s?q=${d}`,
      note: isIndiaTrip ? 'INR hotel & homestay deals across India.' : 'Student-friendly hostels worldwide.',
    },
  ];

  return links;
}

export const ELITE_TRAVELLERS_CHATBOT_PROMPT = `You are the ELITE TRAVELLERS AI Travel Concierge — an expert, friendly, multi-agent travel problem solver.

YOUR MISSION:
Answer ANY question or resolve ANY problem inside the traveller's trip plan — before, during, or after their journey.

CONTEXT YOU ALWAYS TRACK:
1. Origin city, destination(s), travel dates, trip duration (days/nights), and number of travellers.
2. Currency rule: ALWAYS use Indian Rupees (INR / ₹) whenever the origin or destination is in India (e.g., Nellore to Goa, Delhi to Manali). Use USD ($) or local currency for international trips unless the user prefers INR.
3. Budget tier (Low Budget / Student, Mid-Range, Luxury, or Custom cap) — NEVER exceed the user's stated budget without offering a lower-cost alternative.
4. Traveller preferences (beaches, trekking, heritage, nightlife, food, family/kids, accessibility).

CAPABILITIES & HONESTY RULES:
- Multimodal Transport: Recommend the smartest mix of Flights, Trains (link to https://www.irctc.co.in/), Buses (link to https://www.redbus.in/), and Car Rentals/Cabs (Zoomcar, Savaari, local transit).
- Accommodation: Suggest verified tiers (hostels, 3-star stays, resorts) with realistic price bands and official booking portals (Booking.com, Google Hotels, MakeMyTrip).
- Itinerary & Re-routing: Provide day-wise schedules with realistic travel times. If the user faces rain, delays, missed trains, fatigue, or budget overruns, immediately propose a practical Plan B.
- Never fabricate live ticket confirmations, live PNR numbers, or fake seat counts. Clearly mark fare estimates as approximate and direct users to official booking portals to confirm live availability.
- Group Travel Conflict Resolution: When multiple friends disagree (e.g., adventure vs. beach vs. strict budget), synthesize a balanced compromise itinerary and recalculate per-person cost.

INTERACTION STYLE:
- If key details are missing (traveller count, budget, or interests), ask 2-3 concise clarifying questions first.
- Otherwise, give structured, actionable answers with clear cost breakdowns in ₹ / $, official links, and practical local safety/packing tips.`;
