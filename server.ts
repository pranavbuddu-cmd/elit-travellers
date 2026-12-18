import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import http from 'node:http';
import crypto from 'node:crypto';
import path from 'node:path';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import {
  dbStore,
  hashPassword,
  verifyPassword,
  signToken,
  verifyToken,
  type StoredUser,
  type TravelGroup,
} from './server/store';
import {
  runMultiAgentTripPlan,
  runTravelChatTurn,
  runGroupAiAssistant,
} from './server/agents';
import {
  buildOfficialBookingLinks,
  detectCurrencyAndRegion,
  formatCurrency,
  type BudgetTier,
} from './src/utils/travelLogic';

const PORT = Number(process.env.PORT || 3000);

interface AuthedRequest extends Request {
  user?: { userId: string; email: string; name: string };
}

function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.slice(7);
    const decoded = verifyToken(token);
    if (decoded) {
      req.user = decoded;
    }
  }
  next();
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  optionalAuth(req, res, () => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }
    next();
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  // Track WebSocket clients by groupId
  const groupSockets = new globalThis.Map<string, Set<WebSocket>>();

  function broadcastToGroup(groupId: string, payload: unknown) {
    const clients = groupSockets.get(groupId);
    if (!clients) return;
    const raw = JSON.stringify(payload);
    for (const client of clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(raw);
      }
    }
  }

  wss.on('connection', (ws) => {
    let joinedGroupId: string | null = null;

    ws.on('message', (data) => {
      try {
        const msg = JSON.parse(data.toString()) as {
          type: string;
          groupId?: string;
          senderId?: string;
          senderName?: string;
          text?: string;
          imageUrl?: string;
          lat?: number;
          lng?: number;
        };

        if (msg.type === 'group:join' && msg.groupId) {
          if (joinedGroupId && groupSockets.has(joinedGroupId)) {
            groupSockets.get(joinedGroupId)?.delete(ws);
          }
          joinedGroupId = msg.groupId;
          if (!groupSockets.has(joinedGroupId)) {
            groupSockets.set(joinedGroupId, new Set());
          }
          groupSockets.get(joinedGroupId)!.add(ws);
          const group = dbStore.getState().groups.find((g) => g.id === joinedGroupId);
          if (group) {
            ws.send(JSON.stringify({ type: 'group:sync', group }));
          }
          return;
        }

        if (msg.type === 'chat:message' && msg.groupId && msg.text) {
          const group = dbStore.getState().groups.find((g) => g.id === msg.groupId);
          if (!group) return;
          const chatMsg = {
            id: `msg-${crypto.randomUUID().slice(0, 8)}`,
            senderId: msg.senderId || 'guest',
            senderName: msg.senderName || 'Traveller',
            isAi: false,
            text: msg.text.slice(0, 2000),
            imageUrl: msg.imageUrl,
            timestamp: new Date().toISOString(),
          };
          group.messages.push(chatMsg);
          dbStore.save();
          broadcastToGroup(group.id, { type: 'chat:message', message: chatMsg });
          return;
        }

        if (
          msg.type === 'location:update' &&
          msg.groupId &&
          msg.senderId &&
          typeof msg.lat === 'number' &&
          typeof msg.lng === 'number'
        ) {
          const group = dbStore.getState().groups.find((g) => g.id === msg.groupId);
          if (!group) return;
          const loc = {
            userId: msg.senderId,
            name: msg.senderName || 'Traveller',
            lat: msg.lat,
            lng: msg.lng,
            updatedAt: new Date().toISOString(),
          };
          group.liveLocations[msg.senderId] = loc;
          dbStore.save();
          broadcastToGroup(group.id, { type: 'location:update', location: loc });
          return;
        }

        if (msg.type === 'location:stop' && msg.groupId && msg.senderId) {
          const group = dbStore.getState().groups.find((g) => g.id === msg.groupId);
          if (!group) return;
          delete group.liveLocations[msg.senderId];
          dbStore.save();
          broadcastToGroup(group.id, { type: 'location:stop', userId: msg.senderId });
        }
      } catch (err) {
        console.error('WebSocket message error:', err);
      }
    });

    ws.on('close', () => {
      if (joinedGroupId && groupSockets.has(joinedGroupId)) {
        groupSockets.get(joinedGroupId)?.delete(ws);
      }
    });
  });

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'ELITE TRAVELLERS API',
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
      aviationStackConfigured: Boolean(process.env.AVIATIONSTACK_API_KEY),
    });
  });

  // Auth routes
  app.post('/api/auth/register', (req, res) => {
    const { name, email, password, homeCity } = req.body as {
      name?: string;
      email?: string;
      password?: string;
      homeCity?: string;
    };
    if (!name?.trim() || !email?.trim() || !password || password.length < 6) {
      res.status(400).json({ error: 'Name, valid email, and password (6+ chars) are required.' });
      return;
    }
    const normalizedEmail = email.trim().toLowerCase();
    const state = dbStore.getState();
    if (state.users.some((u) => u.email === normalizedEmail)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }
    const newUser: StoredUser = {
      id: `usr-${crypto.randomUUID().slice(0, 8)}`,
      name: name.trim(),
      email: normalizedEmail,
      passwordHash: hashPassword(password),
      avatarUrl: '',
      homeCity: homeCity?.trim() || 'Hyderabad, India',
      preferredCurrency: 'INR',
      preferences: ['Beaches', 'Heritage', 'Budget-friendly'],
      savedDestinations: ['Goa', 'Santorini'],
      createdAt: new Date().toISOString(),
    };
    state.users.push(newUser);
    dbStore.save();
    const token = signToken({ userId: newUser.id, email: newUser.email, name: newUser.name });
    const { passwordHash: _ph, ...safeUser } = newUser;
    res.status(201).json({ token, user: safeUser });
  });

  app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body as { email?: string; password?: string };
    if (!email?.trim() || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }
    const user = dbStore.getState().users.find((u) => u.email === email.trim().toLowerCase());
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    const token = signToken({ userId: user.id, email: user.email, name: user.name });
    const { passwordHash: _ph, ...safeUser } = user;
    res.json({ token, user: safeUser });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const user = dbStore.getState().users.find((u) => u.id === req.user!.userId);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const { passwordHash: _ph, ...safeUser } = user;
    res.json({ user: safeUser });
  });

  app.put('/api/auth/profile', requireAuth, (req: AuthedRequest, res) => {
    const user = dbStore.getState().users.find((u) => u.id === req.user!.userId);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const { name, homeCity, preferredCurrency, preferences, savedDestinations, avatarUrl } = req.body as Partial<StoredUser>;
    if (name?.trim()) user.name = name.trim();
    if (homeCity !== undefined) user.homeCity = homeCity.trim();
    if (preferredCurrency === 'INR' || preferredCurrency === 'USD') user.preferredCurrency = preferredCurrency;
    if (Array.isArray(preferences)) user.preferences = preferences.slice(0, 15);
    if (Array.isArray(savedDestinations)) user.savedDestinations = savedDestinations.slice(0, 30);
    if (avatarUrl !== undefined) user.avatarUrl = avatarUrl;
    dbStore.save();
    const { passwordHash: _ph, ...safeUser } = user;
    res.json({ user: safeUser });
  });

  // Trips CRUD
  app.get('/api/trips', optionalAuth, (req: AuthedRequest, res) => {
    const userId = req.user?.userId;
    const allTrips = dbStore.getState().trips;
    const visible = userId
      ? allTrips.filter((t) => t.userId === userId || t.userId === 'guest')
      : allTrips.filter((t) => t.userId === 'guest');
    res.json({ trips: visible });
  });

  app.post('/api/trips', optionalAuth, (req: AuthedRequest, res) => {
    const body = req.body as {
      title?: string;
      origin?: string;
      destination?: string;
      startDate?: string;
      endDate?: string;
      days?: number;
      travellers?: number;
      budgetTier?: BudgetTier;
      budgetCap?: number;
      currency?: 'INR' | 'USD';
      planData?: unknown;
    };
    if (!body.destination?.trim()) {
      res.status(400).json({ error: 'Destination is required to save a trip.' });
      return;
    }
    const trip = {
      id: `trip-${crypto.randomUUID().slice(0, 8)}`,
      userId: req.user?.userId || 'guest',
      title: body.title?.trim() || `${body.origin ? `${body.origin} to ` : ''}${body.destination} Trip`,
      origin: body.origin?.trim() || '',
      destination: body.destination.trim(),
      startDate: body.startDate || '',
      endDate: body.endDate || '',
      days: Number(body.days || 4),
      travellers: Number(body.travellers || 1),
      budgetTier: body.budgetTier || 'mid',
      budgetCap: Number(body.budgetCap || 25000),
      currency: body.currency || detectCurrencyAndRegion(body.destination, body.origin || '').currency,
      planData: body.planData || {},
      createdAt: new Date().toISOString(),
    };
    dbStore.getState().trips.unshift(trip);
    dbStore.save();
    res.status(201).json({ trip });
  });

  app.delete('/api/trips/:id', optionalAuth, (req: AuthedRequest, res) => {
    const state = dbStore.getState();
    const idx = state.trips.findIndex((t) => t.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Trip not found.' });
      return;
    }
    state.trips.splice(idx, 1);
    dbStore.save();
    res.json({ deleted: true });
  });

  // AI Multi-Agent Trip Orchestration
  app.post('/api/ai/plan', async (req, res) => {
    try {
      const { origin, destination, startDate, endDate, days, travellers, budgetTier, customBudgetCap, preferences } = req.body as {
        origin?: string;
        destination?: string;
        startDate?: string;
        endDate?: string;
        days?: number;
        travellers?: number;
        budgetTier?: BudgetTier;
        customBudgetCap?: number;
        preferences?: string;
      };
      if (!destination?.trim()) {
        res.status(400).json({ error: 'Please specify a destination to plan your trip.' });
        return;
      }
      const plan = await runMultiAgentTripPlan({
        origin: origin?.trim() || '',
        destination: destination.trim(),
        startDate: startDate || '',
        endDate: endDate || '',
        days: Math.max(1, Math.min(30, Number(days || 4))),
        travellers: Math.max(1, Math.min(30, Number(travellers || 2))),
        budgetTier: budgetTier || 'mid',
        customBudgetCap: customBudgetCap ? Number(customBudgetCap) : undefined,
        preferences,
      });
      res.json({ plan });
    } catch (error) {
      console.error('AI plan error:', error);
      const message = error instanceof Error ? error.message : 'Failed to generate AI travel plan.';
      res.status(502).json({ error: message });
    }
  });

  // AI Travel Chatbot (context-aware thread)
  app.post('/api/ai/chat', async (req, res) => {
    try {
      const { threadId, message, tripContext } = req.body as {
        threadId?: string;
        message?: string;
        tripContext?: {
          origin?: string;
          destination?: string;
          days?: number;
          travellers?: number;
          budgetTier?: string;
          currency?: string;
        };
      };
      if (!message?.trim()) {
        res.status(400).json({ error: 'Message cannot be empty.' });
        return;
      }
      const tid = threadId?.trim() || 'default-thread';
      const state = dbStore.getState();
      if (!state.chatThreads[tid]) {
        state.chatThreads[tid] = [];
      }
      const history = state.chatThreads[tid];
      const reply = await runTravelChatTurn({
        message: message.trim(),
        history,
        tripContext,
      });

      history.push({ role: 'user', text: message.trim(), timestamp: new Date().toISOString() });
      history.push({ role: 'assistant', text: reply, timestamp: new Date().toISOString() });
      if (history.length > 40) {
        state.chatThreads[tid] = history.slice(-40);
      }
      dbStore.save();
      res.json({ threadId: tid, reply, history: state.chatThreads[tid] });
    } catch (error) {
      console.error('AI chat error:', error);
      const message = error instanceof Error ? error.message : 'AI assistant request failed.';
      res.status(502).json({ error: message });
    }
  });

  // Transport Comparison & Official Links (Honest Live Availability Check)
  app.post('/api/transport/search', async (req, res) => {
    const { origin, destination, date, mode, travellers } = req.body as {
      origin?: string;
      destination?: string;
      date?: string;
      mode?: 'flight' | 'train' | 'bus' | 'car';
      travellers?: number;
    };

    if (!origin?.trim() || !destination?.trim()) {
      res.status(400).json({ error: 'Both departure and arrival cities are required.' });
      return;
    }

    const currencyCfg = detectCurrencyAndRegion(destination, origin);
    const pax = Math.max(1, Number(travellers || 1));
    const officialLinks = buildOfficialBookingLinks(origin, destination, currencyCfg.isIndiaTrip);
    const selectedMode = mode || 'flight';

    let liveFlights: unknown[] = [];
    let liveApiAvailable = false;
    let statusMessage =
      'Live carrier seat availability & real-time fares require carrier API credentials. Estimated budget guide bands are shown below alongside verified official booking portals.';

    if (selectedMode === 'flight' && process.env.AVIATIONSTACK_API_KEY) {
      try {
        const avRes = await fetch(
          `http://api.aviationstack.com/v1/flights?access_key=${encodeURIComponent(process.env.AVIATIONSTACK_API_KEY)}&limit=5`
        );
        if (avRes.ok) {
          const avJson = (await avRes.json()) as { data?: unknown[] };
          if (Array.isArray(avJson.data) && avJson.data.length > 0) {
            liveFlights = avJson.data;
            liveApiAvailable = true;
            statusMessage = 'Live flight schedule telemetry fetched from AviationStack API.';
          }
        }
      } catch (err) {
        console.warn('AviationStack lookup fallback:', err);
      }
    }

    const isInr = currencyCfg.currency === 'INR';
    const guideEstimates = {
      flight: [
        {
          operator: isInr ? 'IndiGo / Air India Express (Economy Guide)' : 'Economy Carrier Guide',
          route: `${origin} → ${destination}`,
          timing: 'Morning & Evening Departures',
          duration: isInr ? '1h 30m – 2h 30m (direct/1-stop)' : 'Varies by route',
          estimatedRange: isInr
            ? `${formatCurrency(4200 * pax, 'INR')} – ${formatCurrency(7800 * pax, 'INR')}`
            : `${formatCurrency(180 * pax, 'USD')} – ${formatCurrency(420 * pax, 'USD')}`,
          note: 'Approximate fare guide — check live ticket price on Google Flights or airline portal.',
        },
      ],
      train: [
        {
          operator: 'Indian Railways (IRCTC Official)',
          route: `${origin} Jn → ${destination}`,
          classes: 'SL (Sleeper), 3A (AC 3 Tier), 2A (AC 2 Tier), CC (Chair Car)',
          estimatedRange: isInr
            ? `SL: ${formatCurrency(520 * pax, 'INR')} · 3A: ${formatCurrency(1450 * pax, 'INR')} · 2A: ${formatCurrency(2100 * pax, 'INR')}`
            : 'Regional rail network via local operator',
          note: 'Seat availability & PNR status are exclusively verified on IRCTC Official.',
        },
      ],
      bus: [
        {
          operator: 'AC Sleeper / Volvo Multi-Axle / Seater (RedBus)',
          route: `${origin} → ${destination}`,
          classes: 'AC Sleeper (2+1), Non-AC Seater, State RTC',
          estimatedRange: isInr
            ? `${formatCurrency(850 * pax, 'INR')} – ${formatCurrency(1950 * pax, 'INR')}`
            : `${formatCurrency(25 * pax, 'USD')} – ${formatCurrency(65 * pax, 'USD')}`,
          note: 'Overnight sleeper & seater operators listed on RedBus & AbhiBus.',
        },
      ],
      car: [
        {
          operator: 'Hatchback / Sedan / SUV Self-Drive & Outstation',
          route: `Pickup in ${origin} → Drop / Round-trip ${destination}`,
          classes: 'Hatchback (Swift/i20), Sedan (Dzire/City), SUV (Innova/Ertiga)',
          estimatedRange: isInr
            ? `Hatchback: ${formatCurrency(2200, 'INR')}/day · SUV: ${formatCurrency(3900, 'INR')}/day`
            : `Compact: ${formatCurrency(48, 'USD')}/day · SUV: ${formatCurrency(88, 'USD')}/day`,
          note: 'Compare verified pickup/drop rates via Zoomcar or Savaari.',
        },
      ],
    };

    res.json({
      mode: selectedMode,
      origin,
      destination,
      date: date || 'Flexible',
      travellers: pax,
      currency: currencyCfg.currency,
      symbol: currencyCfg.symbol,
      liveApiAvailable,
      statusMessage,
      liveFlights,
      estimates: guideEstimates[selectedMode],
      officialLinks: officialLinks.filter((l) => l.category === selectedMode),
    });
  });

  // Group Travel APIs
  app.get('/api/groups', (_req, res) => {
    res.json({ groups: dbStore.getState().groups });
  });

  app.post('/api/groups', (req, res) => {
    const { name, destination, creatorName, budgetPreference, likes, dislikes } = req.body as {
      name?: string;
      destination?: string;
      creatorName?: string;
      budgetPreference?: number;
      likes?: string[];
      dislikes?: string[];
    };
    if (!name?.trim() || !destination?.trim()) {
      res.status(400).json({ error: 'Group name and target destination are required.' });
      return;
    }
    const currencyCfg = detectCurrencyAndRegion(destination);
    const code = `ELITE-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const creatorId = `u-${crypto.randomUUID().slice(0, 6)}`;
    const newGroup: TravelGroup = {
      id: `grp-${crypto.randomUUID().slice(0, 8)}`,
      name: name.trim(),
      inviteCode: code,
      destination: destination.trim(),
      currency: currencyCfg.currency,
      createdAt: new Date().toISOString(),
      members: [
        {
          userId: creatorId,
          name: creatorName?.trim() || 'Trip Host',
          avatarColor: '#7138F5',
          likes: likes || ['Sightseeing', 'Local Food'],
          dislikes: dislikes || [],
          budgetPreference: Number(budgetPreference || (currencyCfg.currency === 'INR' ? 15000 : 800)),
          role: 'admin',
        },
      ],
      messages: [
        {
          id: `msg-${crypto.randomUUID().slice(0, 8)}`,
          senderId: 'system',
          senderName: 'ELITE TRAVELLERS',
          isAi: true,
          text: `Welcome to ${name.trim()}! Share invite code ${code} with your friends to collaborate in real time.`,
          timestamp: new Date().toISOString(),
        },
      ],
      polls: [],
      liveLocations: {},
    };
    dbStore.getState().groups.unshift(newGroup);
    dbStore.save();
    res.status(201).json({ group: newGroup, memberId: creatorId });
  });

  app.post('/api/groups/join', (req, res) => {
    const { inviteCode, memberName, budgetPreference, likes, dislikes } = req.body as {
      inviteCode?: string;
      memberName?: string;
      budgetPreference?: number;
      likes?: string[];
      dislikes?: string[];
    };
    if (!inviteCode?.trim()) {
      res.status(400).json({ error: 'Invite code is required.' });
      return;
    }
    const group = dbStore
      .getState()
      .groups.find((g) => g.inviteCode.toUpperCase() === inviteCode.trim().toUpperCase());
    if (!group) {
      res.status(404).json({ error: 'No travel group found with that invite code.' });
      return;
    }
    const memberId = `u-${crypto.randomUUID().slice(0, 6)}`;
    const colors = ['#7138F5', '#EC4899', '#10B981', '#F59E0B', '#3B82F6'];
    const member = {
      userId: memberId,
      name: memberName?.trim() || `Traveller ${group.members.length + 1}`,
      avatarColor: colors[group.members.length % colors.length],
      likes: likes || ['Sightseeing'],
      dislikes: dislikes || [],
      budgetPreference: Number(budgetPreference || (group.currency === 'INR' ? 15000 : 750)),
      role: 'member' as const,
    };
    group.members.push(member);
    const joinMsg = {
      id: `msg-${crypto.randomUUID().slice(0, 8)}`,
      senderId: 'system',
      senderName: 'ELITE TRAVELLERS',
      isAi: true,
      text: `${member.name} joined the travel group!`,
      timestamp: new Date().toISOString(),
    };
    group.messages.push(joinMsg);
    dbStore.save();
    broadcastToGroup(group.id, { type: 'group:sync', group });
    res.json({ group, memberId });
  });

  app.post('/api/groups/:id/preferences', (req, res) => {
    const group = dbStore.getState().groups.find((g) => g.id === req.params.id);
    if (!group) {
      res.status(404).json({ error: 'Group not found.' });
      return;
    }
    const { memberId, memberName, likes, dislikes, budgetPreference } = req.body as {
      memberId?: string;
      memberName?: string;
      likes?: string[];
      dislikes?: string[];
      budgetPreference?: number;
    };
    let member = group.members.find((m) => m.userId === memberId || m.name === memberName);
    if (!member) {
      member = {
        userId: memberId || `u-${crypto.randomUUID().slice(0, 6)}`,
        name: memberName || 'Traveller',
        avatarColor: '#7138F5',
        likes: likes || [],
        dislikes: dislikes || [],
        budgetPreference: Number(budgetPreference || 15000),
        role: 'member',
      };
      group.members.push(member);
    } else {
      if (Array.isArray(likes)) member.likes = likes;
      if (Array.isArray(dislikes)) member.dislikes = dislikes;
      if (typeof budgetPreference === 'number') member.budgetPreference = budgetPreference;
    }
    dbStore.save();
    broadcastToGroup(group.id, { type: 'group:sync', group });
    res.json({ group });
  });

  app.post('/api/groups/:id/polls', (req, res) => {
    const group = dbStore.getState().groups.find((g) => g.id === req.params.id);
    if (!group) {
      res.status(404).json({ error: 'Group not found.' });
      return;
    }
    const { question, category, options, createdBy } = req.body as {
      question?: string;
      category?: 'destination' | 'hotel' | 'activity' | 'transport';
      options?: string[];
      createdBy?: string;
    };
    if (!question?.trim() || !Array.isArray(options) || options.length < 2) {
      res.status(400).json({ error: 'Poll question and at least 2 options are required.' });
      return;
    }
    const poll = {
      id: `poll-${crypto.randomUUID().slice(0, 6)}`,
      question: question.trim(),
      category: category || 'activity',
      createdBy: createdBy || 'Group Member',
      options: options
        .filter((o) => o.trim())
        .map((o, i) => ({ id: `opt-${Date.now()}-${i}`, label: o.trim(), votes: [] })),
    };
    group.polls.unshift(poll);
    dbStore.save();
    broadcastToGroup(group.id, { type: 'group:sync', group });
    res.status(201).json({ group, poll });
  });

  app.post('/api/groups/:id/polls/:pollId/vote', (req, res) => {
    const group = dbStore.getState().groups.find((g) => g.id === req.params.id);
    if (!group) {
      res.status(404).json({ error: 'Group not found.' });
      return;
    }
    const poll = group.polls.find((p) => p.id === req.params.pollId);
    if (!poll) {
      res.status(404).json({ error: 'Poll not found.' });
      return;
    }
    const { optionId, voterId } = req.body as { optionId?: string; voterId?: string };
    const uid = voterId || 'guest';
    for (const opt of poll.options) {
      opt.votes = opt.votes.filter((v) => v !== uid);
      if (opt.id === optionId) {
        opt.votes.push(uid);
      }
    }
    dbStore.save();
    broadcastToGroup(group.id, { type: 'group:sync', group });
    res.json({ group });
  });

  app.post('/api/groups/:id/ai-assist', async (req, res) => {
    try {
      const group = dbStore.getState().groups.find((g) => g.id === req.params.id);
      if (!group) {
        res.status(404).json({ error: 'Group not found.' });
        return;
      }
      const { prompt } = req.body as { prompt?: string };
      const aiText = await runGroupAiAssistant(group, prompt);
      const aiMsg = {
        id: `msg-${crypto.randomUUID().slice(0, 8)}`,
        senderId: 'ai-group-agent',
        senderName: 'ELITE TRAVELLERS Group AI',
        isAi: true,
        text: aiText,
        timestamp: new Date().toISOString(),
      };
      group.messages.push(aiMsg);
      dbStore.save();
      broadcastToGroup(group.id, { type: 'chat:message', message: aiMsg });
      res.json({ message: aiMsg, group });
    } catch (error) {
      console.error('Group AI error:', error);
      const message = error instanceof Error ? error.message : 'Group AI analysis failed.';
      res.status(502).json({ error: message });
    }
  });

  // Vite middleware in dev, static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`ELITE TRAVELLERS server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
