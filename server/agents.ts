import { GoogleGenAI } from '@google/genai';
import {
  ELITE_TRAVELLERS_CHATBOT_PROMPT,
  calculateBudgetBreakdown,
  detectCurrencyAndRegion,
  type BudgetTier,
} from '../src/utils/travelLogic';
import type { ChatThreadMessage, TravelGroup } from './store';

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export interface MultiAgentPlanRequest {
  origin: string;
  destination: string;
  startDate: string;
  endDate: string;
  days: number;
  travellers: number;
  budgetTier: BudgetTier;
  customBudgetCap?: number;
  preferences?: string;
}

export async function runMultiAgentTripPlan(req: MultiAgentPlanRequest) {
  const currencyCfg = detectCurrencyAndRegion(req.destination, req.origin);
  const budget = calculateBudgetBreakdown({
    destination: req.destination,
    origin: req.origin,
    travellers: req.travellers,
    days: req.days,
    tier: req.budgetTier,
    customBudgetCap: req.customBudgetCap,
  });

  const ai = getAiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured in server secrets.');
  }

  const prompt = `Coordinate the 11 ELITE TRAVELLERS specialized agents for this trip:
Origin: ${req.origin || 'Flexible'}
Destination: ${req.destination}
Dates: ${req.startDate || 'Flexible'} to ${req.endDate || 'Flexible'} (${req.days} days)
Travellers: ${req.travellers}
Budget Tier: ${req.budgetTier}
Target Budget Cap: ${currencyCfg.symbol}${budget.budgetCap} (${currencyCfg.currency})
Preferences: ${req.preferences || 'Balanced sightseeing, local cuisine, and comfortable transit'}

IMPORTANT RULES:
- Use ${currencyCfg.currency} (${currencyCfg.symbol}) for ALL prices and cost estimates.
- Keep total estimated costs within ${currencyCfg.symbol}${budget.budgetCap} when possible.
- Never fabricate live flight numbers, live train seat counts, or confirmed reservations; give realistic estimated guidance and note official booking portals (IRCTC for Indian trains, RedBus for buses, official airlines/Zoomcar/Booking.com).
- Include accurate real-world latitude/longitude coordinates for each itinerary stop so it renders cleanly on Google Maps.`;

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: prompt,
    system_instruction:
      'You are the ELITE TRAVELLERS 11-agent orchestrator (Travel Assistant, Flight, Train, Bus, Car Rental, Hotel, Itinerary, Budget, Group Preference, Map, Recommendation). Return crisp, realistic, accurate structured JSON.',
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          summary: { type: 'string' },
          highlights: { type: 'array', items: { type: 'string' } },
          agentTrace: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                agent: { type: 'string' },
                status: { type: 'string' },
                note: { type: 'string' },
              },
              required: ['agent', 'status', 'note'],
            },
          },
          transportRecommendation: {
            type: 'object',
            properties: {
              bestMode: { type: 'string' },
              flightAdvice: { type: 'string' },
              trainAdvice: { type: 'string' },
              busAdvice: { type: 'string' },
              carAdvice: { type: 'string' },
            },
            required: ['bestMode', 'flightAdvice', 'trainAdvice', 'busAdvice', 'carAdvice'],
          },
          stayRecommendation: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                area: { type: 'string' },
                tier: { type: 'string' },
                estimatedPerNight: { type: 'number' },
                whyItFits: { type: 'string' },
              },
              required: ['name', 'area', 'tier', 'estimatedPerNight', 'whyItFits'],
            },
          },
          days: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                day: { type: 'integer' },
                title: { type: 'string' },
                estimatedDayCost: { type: 'number' },
                stops: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      time: { type: 'string' },
                      title: { type: 'string' },
                      category: { type: 'string' },
                      note: { type: 'string' },
                      lat: { type: 'number' },
                      lng: { type: 'number' },
                    },
                    required: ['time', 'title', 'category', 'note', 'lat', 'lng'],
                  },
                },
              },
              required: ['day', 'title', 'estimatedDayCost', 'stops'],
            },
          },
        },
        required: [
          'summary',
          'highlights',
          'agentTrace',
          'transportRecommendation',
          'stayRecommendation',
          'days',
        ],
      },
    },
  });

  const rawText = interaction.output_text?.trim();
  if (!rawText) {
    throw new Error('Gemini returned an empty response for trip orchestration.');
  }

  const parsed = JSON.parse(rawText);
  return {
    currency: currencyCfg.currency,
    symbol: currencyCfg.symbol,
    isIndiaTrip: currencyCfg.isIndiaTrip,
    budget,
    ...parsed,
  };
}

export async function runTravelChatTurn(params: {
  message: string;
  history: ChatThreadMessage[];
  tripContext?: {
    origin?: string;
    destination?: string;
    days?: number;
    travellers?: number;
    budgetTier?: string;
    currency?: string;
  };
}) {
  const ai = getAiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured in server secrets.');
  }

  const contextBlock = params.tripContext
    ? `\nACTIVE TRIP CONTEXT:\n- Origin: ${params.tripContext.origin || 'Not specified'}\n- Destination: ${params.tripContext.destination || 'Not specified'}\n- Duration: ${params.tripContext.days || 'Not specified'} days\n- Travellers: ${params.tripContext.travellers || 'Not specified'}\n- Budget Tier: ${params.tripContext.budgetTier || 'Not specified'}\n- Currency: ${params.tripContext.currency || 'INR if India, else USD'}`
    : '';

  const historyText = params.history
    .slice(-10)
    .map((m) => `${m.role === 'user' ? 'Traveller' : 'ELITE TRAVELLERS AI'}: ${m.text}`)
    .join('\n');

  const composedInput = `${historyText ? `CONVERSATION HISTORY:\n${historyText}\n\n` : ''}Traveller: ${params.message}`;

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: composedInput,
    system_instruction: `${ELITE_TRAVELLERS_CHATBOT_PROMPT}${contextBlock}`,
    store: false,
  });

  return interaction.output_text?.trim() || 'I could not generate a response right now. Please try again.';
}

export async function runGroupAiAssistant(group: TravelGroup, userPrompt?: string) {
  const ai = getAiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured in server secrets.');
  }

  const membersSummary = group.members
    .map(
      (m) =>
        `- ${m.name}: Likes [${m.likes.join(', ') || 'Open'}], Dislikes [${m.dislikes.join(', ') || 'None'}], Budget: ${group.currency === 'INR' ? '₹' : '$'}${m.budgetPreference}`
    )
    .join('\n');

  const recentChat = group.messages
    .slice(-12)
    .map((m) => `${m.senderName}: ${m.text}`)
    .join('\n');

  const prompt = `Analyze this group travel discussion and preferences for "${group.name}" (Destination: ${group.destination}, Currency: ${group.currency}):

MEMBERS & PREFERENCES:
${membersSummary}

RECENT GROUP CHAT:
${recentChat}

${userPrompt ? `SPECIFIC REQUEST FROM GROUP: ${userPrompt}` : 'Synthesize common interests, resolve conflicting preferences, recommend the best destination/itinerary fit for the majority, and calculate per-person & group expenses.'}`;

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: prompt,
    system_instruction:
      'You are the ELITE TRAVELLERS Group Preference & Recommendation AI Agent. Analyze every member’s likes, dislikes, and budget, resolve conflicts fairly, recommend consensus activities everyone enjoys, and recalculate total & per-person costs in the group currency.',
    store: false,
  });

  return interaction.output_text?.trim() || 'Unable to analyze group preferences right now.';
}
