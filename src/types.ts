import type { BudgetBreakdown, BudgetTier } from './utils/travelLogic';

export type AppView =
  | 'home'
  | 'plan'
  | 'transport'
  | 'explore'
  | 'groups'
  | 'dashboard'
  | 'about';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  avatarUrl: string;
  homeCity: string;
  preferredCurrency: 'INR' | 'USD';
  preferences: string[];
  savedDestinations: string[];
}

export interface AgentTraceItem {
  agent: string;
  status: string;
  note: string;
}

export interface ItineraryStop {
  time: string;
  title: string;
  category: string;
  note: string;
  lat: number;
  lng: number;
}

export interface ItineraryDay {
  day: number;
  title: string;
  estimatedDayCost: number;
  stops: ItineraryStop[];
}

export interface GeneratedTripPlan {
  currency: 'INR' | 'USD';
  symbol: '₹' | '$';
  isIndiaTrip: boolean;
  budget: BudgetBreakdown;
  summary: string;
  highlights: string[];
  agentTrace: AgentTraceItem[];
  transportRecommendation?: {
    bestMode: string;
    flightAdvice: string;
    trainAdvice: string;
    busAdvice: string;
    carAdvice: string;
  };
  stayRecommendation?: Array<{
    name: string;
    area: string;
    tier: string;
    estimatedPerNight: number;
    whyItFits: string;
  }>;
  days: ItineraryDay[];
}

export interface SavedTrip {
  id: string;
  userId: string;
  title: string;
  origin: string;
  destination: string;
  startDate: string;
  endDate: string;
  days: number;
  travellers: number;
  budgetTier: BudgetTier;
  budgetCap: number;
  currency: 'INR' | 'USD';
  planData: Partial<GeneratedTripPlan>;
  createdAt: string;
}

export interface SearchQueryParams {
  origin: string;
  destination: string;
  startDate: string;
  endDate: string;
  days: number;
  travellers: number;
  budgetTier: BudgetTier;
  customBudgetCap?: number;
  preferences: string;
}
