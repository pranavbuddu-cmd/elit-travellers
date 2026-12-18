import { useState } from 'react';
import { Bot, Copy, Check, Database, Globe, Layers, ShieldCheck } from 'lucide-react';
import { ELITE_TRAVELLERS_CHATBOT_PROMPT } from '../utils/travelLogic';

export function AboutView() {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(ELITE_TRAVELLERS_CHATBOT_PROMPT);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const agents = [
    '01. Travel Assistant Agent — Understands natural language & clarifies requirements.',
    '02. Flight Agent — Evaluates flight bands & official carrier portals (AviationStack ready).',
    '03. Train Agent — Maps rail connectors & classes with official IRCTC booking links.',
    '04. Bus Agent — Compares AC Sleeper / Seater routes with official RedBus links.',
    '05. Car Rental Agent — Estimates hatchback, sedan & SUV rentals via Zoomcar & Savaari.',
    '06. Hotel Agent — Matches hostels, 3-star stays, and luxury resorts to your budget.',
    '07. Itinerary Agent — Builds day-wise schedules with realistic travel pacing.',
    '08. Budget Agent — Enforces INR (₹) / USD ($) caps across 6 cost categories.',
    '09. Group Preference Agent — Synthesizes likes, dislikes & budgets across squad members.',
    '10. Map Agent — Attaches verified coordinates for Google Satellite & 3D route views.',
    '11. Recommendation Agent — Unifies all agent outputs into a cohesive travel plan.',
  ];

  return (
    <div className="mx-auto max-w-[1200px] px-5 py-8 md:px-10 text-white space-y-8">
      <div className="rounded-3xl border border-white/15 bg-[#0D132E]/90 p-6 sm:p-8">
        <h1 className="font-display text-3xl font-bold">About ELITE TRAVELLERS</h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-300">
          ELITE TRAVELLERS is a complete multi-agent AI travel ecosystem designed for both solo
          explorers and friend squads. Every Indian domestic journey automatically calculates costs
          in Indian Rupees (₹), links directly to official reservation portals (IRCTC, RedBus,
          airlines, Zoomcar, Booking.com), and visualizes every stop on Google Maps Satellite.
        </p>

        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <Layers className="h-5 w-5 text-[#B58AFF]" />
            <div className="mt-2 font-semibold text-sm">11 Specialized AI Agents</div>
            <p className="mt-1 text-xs text-slate-400">
              Live Gemini server-side orchestration plus a complete Python LangGraph + Groq backend
              package in <code className="text-slate-200">backend/</code>.
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <Database className="h-5 w-5 text-[#B58AFF]" />
            <div className="mt-2 font-semibold text-sm">PostgreSQL & WebSockets</div>
            <p className="mt-1 text-xs text-slate-400">
              Includes 13 SQLAlchemy ORM models, JWT auth, workflow checkpoints, and real-time
              WebSocket group chat & GPS rooms.
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <ShieldCheck className="h-5 w-5 text-[#B58AFF]" />
            <div className="mt-2 font-semibold text-sm">Zero Fake Bookings</div>
            <p className="mt-1 text-xs text-slate-400">
              Never fabricates live seat counts or PNR confirmations — always provides clear guides
              and official booking links.
            </p>
          </div>
        </div>
      </div>

      {/* 11 Agents List */}
      <div className="rounded-3xl border border-white/15 bg-[#0D132E]/90 p-6 sm:p-8">
        <h2 className="font-display text-xl font-bold flex items-center gap-2 mb-4">
          <Globe className="h-5 w-5 text-[#B58AFF]" />
          <span>Multi-Agent Architecture</span>
        </h2>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {agents.map((a) => (
            <div
              key={a}
              className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-xs text-slate-200"
            >
              {a}
            </div>
          ))}
        </div>
      </div>

      {/* Copyable Chatbot Prompt */}
      <div className="rounded-3xl border border-white/15 bg-[#0D132E]/90 p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-xl font-bold flex items-center gap-2">
              <Bot className="h-5 w-5 text-[#B58AFF]" />
              <span>Universal Traveller Problem-Solver Chatbot Prompt</span>
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Copy this exact system prompt for your Groq / LangChain / Gemini travel assistant.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="purple-gradient-btn flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            <span>{copied ? 'Prompt Copied' : 'Copy System Prompt'}</span>
          </button>
        </div>
        <pre className="whitespace-pre-wrap rounded-2xl border border-white/10 bg-[#080D20] p-4 text-xs leading-relaxed text-slate-200 font-sans">
          {ELITE_TRAVELLERS_CHATBOT_PROMPT}
        </pre>
      </div>
    </div>
  );
}
