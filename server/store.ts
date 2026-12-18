import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export interface StoredUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  avatarUrl: string;
  homeCity: string;
  preferredCurrency: 'INR' | 'USD';
  preferences: string[];
  savedDestinations: string[];
  createdAt: string;
}

export interface StoredTrip {
  id: string;
  userId: string;
  title: string;
  origin: string;
  destination: string;
  startDate: string;
  endDate: string;
  days: number;
  travellers: number;
  budgetTier: 'low' | 'mid' | 'luxury' | 'custom';
  budgetCap: number;
  currency: 'INR' | 'USD';
  planData: unknown;
  createdAt: string;
}

export interface GroupMember {
  userId: string;
  name: string;
  avatarColor: string;
  likes: string[];
  dislikes: string[];
  budgetPreference: number;
  role: 'admin' | 'member';
}

export interface GroupPollOption {
  id: string;
  label: string;
  votes: string[];
}

export interface GroupPoll {
  id: string;
  question: string;
  category: 'destination' | 'hotel' | 'activity' | 'transport';
  options: GroupPollOption[];
  createdBy: string;
}

export interface GroupMessage {
  id: string;
  senderId: string;
  senderName: string;
  isAi: boolean;
  text: string;
  imageUrl?: string;
  timestamp: string;
}

export interface LiveLocation {
  userId: string;
  name: string;
  lat: number;
  lng: number;
  updatedAt: string;
}

export interface TravelGroup {
  id: string;
  name: string;
  inviteCode: string;
  destination: string;
  currency: 'INR' | 'USD';
  members: GroupMember[];
  messages: GroupMessage[];
  polls: GroupPoll[];
  liveLocations: Record<string, LiveLocation>;
  createdAt: string;
}

export interface ChatThreadMessage {
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
}

export interface DatabaseState {
  users: StoredUser[];
  trips: StoredTrip[];
  groups: TravelGroup[];
  chatThreads: Record<string, ChatThreadMessage[]>;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'elite_travellers_db.json');

function createSeedState(): DatabaseState {
  return {
    users: [],
    trips: [
      {
        id: 'demo-trip-goa',
        userId: 'guest',
        title: 'Nellore to Goa Friends Escape (Demo)',
        origin: 'Nellore',
        destination: 'Goa',
        startDate: '2026-12-26',
        endDate: '2026-12-29',
        days: 4,
        travellers: 4,
        budgetTier: 'mid',
        budgetCap: 68000,
        currency: 'INR',
        createdAt: new Date().toISOString(),
        planData: {
          summary:
            'Balanced 4-day coastal & heritage escape from Nellore to Goa for 4 friends under ₹68,000 total (₹17,000 per person) including trains/buses, beach stays, scooters, and fort sunsets.',
          agentTrace: [
            { agent: 'Travel Assistant Agent', status: 'Completed', note: 'Parsed 4-day Nellore → Goa group trip for 4 travellers in INR.' },
            { agent: 'Flight Agent', status: 'Completed', note: 'Checked Tirupati/Chennai → Goa Mopa/Dabolim flight bands & official carrier links.' },
            { agent: 'Train Agent', status: 'Completed', note: 'Mapped Nellore/Vijayawada rail connectors to Madgaon (MAO) via IRCTC.' },
            { agent: 'Bus Agent', status: 'Completed', note: 'Mapped AC Sleeper options via Hyderabad/Bengaluru on RedBus.' },
            { agent: 'Car Rental Agent', status: 'Completed', note: 'Estimated hatchback/SUV rental & local scooter options.' },
            { agent: 'Hotel Agent', status: 'Completed', note: 'Selected budget-friendly beach cottages & mid-range resorts.' },
            { agent: 'Itinerary Agent', status: 'Completed', note: 'Built North Goa, South Goa & Dudhsagar balanced 4-day plan.' },
            { agent: 'Budget Agent', status: 'Completed', note: 'Verified total stays within ₹68,000 (₹17,000/person).' },
            { agent: 'Group Preference Agent', status: 'Completed', note: 'Blended beach relaxation, trekking, and sightseeing.' },
            { agent: 'Map Agent', status: 'Completed', note: 'Plotted Calangute, Chapora, Fontainhas & Palolem coordinates.' },
            { agent: 'Recommendation Agent', status: 'Completed', note: 'Compiled final actionable plan with official links.' },
          ],
          highlights: ['Baga & Anjuna Sunset', 'Chapora Fort & Aguada', 'Fontainhas Latin Quarter', 'Palolem Kayak & Beach'],
          days: [
            {
              day: 1,
              title: 'Arrival & North Goa Coastal Warmup',
              estimatedDayCost: 14800,
              stops: [
                { time: '09:30', title: 'Check-in near Calangute / Candolim', category: 'Stay', note: 'Drop luggage and rent 2-wheelers or hatchback', lat: 15.5439, lng: 73.7553 },
                { time: '13:00', title: 'Goan Thali Lunch at Souza Lobo / Local Shack', category: 'Food', note: 'Authentic coastal lunch within ₹350–₹550/person', lat: 15.5494, lng: 73.7535 },
                { time: '17:00', title: 'Chapora Fort & Vagator Sunset', category: 'Sightseeing', note: 'Panoramic Arabian Sea cliffs', lat: 15.6061, lng: 73.7367 },
              ],
            },
            {
              day: 2,
              title: 'Forts, Water Sports & Anjuna Markets',
              estimatedDayCost: 17600,
              stops: [
                { time: '09:00', title: 'Fort Aguada & Sinquerim Lighthouse', category: 'Heritage', note: '17th-century Portuguese fort views', lat: 15.4922, lng: 73.7737 },
                { time: '14:30', title: 'Baga Beach Parasailing & Jet Ski', category: 'Adventure', note: 'Negotiate combo packages in INR', lat: 15.5553, lng: 73.7517 },
                { time: '19:30', title: 'Anjuna Night Market & Live Music', category: 'Culture', note: 'Street food, crafts, and music', lat: 15.5736, lng: 73.7407 },
              ],
            },
            {
              day: 3,
              title: 'Old Goa Heritage & Fontainhas Walk',
              estimatedDayCost: 15200,
              stops: [
                { time: '10:00', title: 'Basilica of Bom Jesus (Old Goa)', category: 'Heritage', note: 'UNESCO World Heritage landmark', lat: 15.5009, lng: 73.9116 },
                { time: '13:30', title: 'Panjim Fontainhas Latin Quarter', category: 'Sightseeing', note: 'Colorful Portuguese lanes & bakeries', lat: 15.4966, lng: 73.8295 },
                { time: '17:30', title: 'Mandovi River Sunset Ferry & Miramar', category: 'Leisure', note: 'Evening promenade along the Mandovi', lat: 15.4820, lng: 73.8070 },
              ],
            },
            {
              day: 4,
              title: 'South Goa Serenity & Departure',
              estimatedDayCost: 14400,
              stops: [
                { time: '08:30', title: 'Palolem Beach Kayaking', category: 'Beach', note: 'Calm crescent bay ideal for kayaking', lat: 15.0100, lng: 74.0232 },
                { time: '12:30', title: 'Cabo de Rama Cliff Viewpoint', category: 'Adventure', note: 'Dramatic cliffside fort above the ocean', lat: 15.0883, lng: 73.9206 },
                { time: '18:00', title: 'Madgaon Junction / Airport Return', category: 'Transit', note: 'Board overnight train/bus or evening flight', lat: 15.2696, lng: 73.9698 },
              ],
            },
          ],
        },
      },
    ],
    groups: [
      {
        id: 'grp-goa-squad',
        name: 'Goa Squad — Nellore Crew (Demo)',
        inviteCode: 'ELITE-GOA4',
        destination: 'Goa, India',
        currency: 'INR',
        createdAt: new Date().toISOString(),
        members: [
          { userId: 'm1', name: 'Aarav', avatarColor: '#7138F5', likes: ['Adventure', 'Trekking', 'Forts'], dislikes: ['Expensive clubs'], budgetPreference: 15000, role: 'admin' },
          { userId: 'm2', name: 'Diya', avatarColor: '#EC4899', likes: ['Beaches', 'Cafes', 'Kayaking'], dislikes: ['Long overnight walks'], budgetPreference: 18000, role: 'member' },
          { userId: 'm3', name: 'Karthik', avatarColor: '#10B981', likes: ['Budget-friendly', 'Street food', 'Trains'], dislikes: ['Luxury resorts'], budgetPreference: 12000, role: 'member' },
          { userId: 'm4', name: 'Meera', avatarColor: '#F59E0B', likes: ['Sightseeing', 'Heritage', 'Photography'], dislikes: ['Rushed schedules'], budgetPreference: 16000, role: 'member' },
        ],
        messages: [
          {
            id: 'msg-1',
            senderId: 'm1',
            senderName: 'Aarav',
            isAi: false,
            text: 'Hey team! Planning our 4-day Nellore to Goa trip. Drop your preferences and budget in INR!',
            timestamp: new Date(Date.now() - 3600_000).toISOString(),
          },
          {
            id: 'msg-2',
            senderId: 'm2',
            senderName: 'Diya',
            isAi: false,
            text: 'I prefer beaches and kayaking at Palolem! Budget around ₹18,000.',
            timestamp: new Date(Date.now() - 2400_000).toISOString(),
          },
          {
            id: 'msg-3',
            senderId: 'm3',
            senderName: 'Karthik',
            isAi: false,
            text: 'Let us keep it budget-friendly around ₹12,000–₹15,000 per person via IRCTC train or RedBus sleeper.',
            timestamp: new Date(Date.now() - 1200_000).toISOString(),
          },
        ],
        polls: [
          {
            id: 'poll-1',
            question: 'Which stay area should we lock for 3 nights?',
            category: 'hotel',
            createdBy: 'Aarav',
            options: [
              { id: 'opt-1', label: 'North Goa Hostels & Cottages (Anjuna)', votes: ['m1', 'm3'] },
              { id: 'opt-2', label: 'South Goa Beachfront Cabins (Palolem)', votes: ['m2'] },
              { id: 'opt-3', label: 'Split: 2 nights North + 1 night South', votes: ['m4'] },
            ],
          },
        ],
        liveLocations: {},
      },
    ],
    chatThreads: {},
  };
}

class JsonStore {
  private state: DatabaseState;

  constructor() {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(DB_FILE)) {
      try {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        this.state = JSON.parse(raw) as DatabaseState;
      } catch {
        this.state = createSeedState();
        this.persist();
      }
    } else {
      this.state = createSeedState();
      this.persist();
    }
  }

  private persist() {
    fs.writeFileSync(DB_FILE, JSON.stringify(this.state, null, 2), 'utf-8');
  }

  getState(): DatabaseState {
    return this.state;
  }

  save() {
    this.persist();
  }
}

export const dbStore = new JsonStore();

const AUTH_SECRET = process.env.SECRET_KEY || 'elite-travellers-dev-secret-2026';

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, key] = storedHash.split(':');
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(key, 'hex'), Buffer.from(derived, 'hex'));
}

export function signToken(payload: { userId: string; email: string; name: string }): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(
    JSON.stringify({ ...payload, exp: Date.now() + 7 * 24 * 60 * 60 * 1000 })
  ).toString('base64url');
  const signature = crypto
    .createHmac('sha256', AUTH_SECRET)
    .update(`${header}.${body}`)
    .digest('base64url');
  return `${header}.${body}.${signature}`;
}

export function verifyToken(token: string): { userId: string; email: string; name: string } | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [header, body, sig] = parts;
    const expected = crypto
      .createHmac('sha256', AUTH_SECRET)
      .update(`${header}.${body}`)
      .digest('base64url');
    if (sig !== expected) return null;
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf-8')) as {
      userId: string;
      email: string;
      name: string;
      exp: number;
    };
    if (parsed.exp < Date.now()) return null;
    return { userId: parsed.userId, email: parsed.email, name: parsed.name };
  } catch {
    return null;
  }
}
