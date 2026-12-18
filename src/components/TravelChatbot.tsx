import { useState, type FormEvent } from 'react';
import { Send, Bot, User, Copy, Check, Sparkles, Loader2, FileText } from 'lucide-react';
import { ELITE_TRAVELLERS_CHATBOT_PROMPT } from '../utils/travelLogic';

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
}

interface TravelChatbotProps {
  threadId: string;
  tripContext: {
    origin?: string;
    destination?: string;
    days?: number;
    travellers?: number;
    budgetTier?: string;
    currency?: string;
  };
}

const QUICK_PROMPTS = [
  'I want to travel from Nellore to Goa with 4 friends for 4 days on a budget.',
  'Suggest the cheapest train/bus + stay split in ₹ within my budget.',
  'What if it rains on Day 2? Give me an indoor backup plan.',
  'Recalculate expenses if 2 more friends join our trip.',
];

export function TravelChatbot({ threadId, tripContext }: TravelChatbotProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      text: `Hello! I am your ELITE TRAVELLERS AI Travel Concierge. Ask me anything about ${
        tripContext.destination ? `your trip to ${tripContext.destination}` : 'your upcoming trip'
      } — transport (flights, IRCTC trains, RedBus, car rentals), INR budgets, itinerary tweaks, weather backups, or group compromises.`,
      timestamp: new Date().toISOString(),
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPrompt, setShowPrompt] = useState(false);
  const [copied, setCopied] = useState(false);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;
    setError(null);
    const userMsg: ChatMessage = {
      role: 'user',
      text: trimmed,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          threadId,
          message: trimmed,
          tripContext,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'AI Assistant could not respond.');
      }
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: data.reply,
          timestamp: new Date().toISOString(),
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI Travel Assistant.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const handleCopyPrompt = async () => {
    await navigator.clipboard.writeText(ELITE_TRAVELLERS_CHATBOT_PROMPT);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex flex-col rounded-3xl border border-white/15 bg-[#0D132E]/90 text-white shadow-xl overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-5 py-4 bg-[#12193B]/70">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#7138F5]/25 text-[#B58AFF]">
            <Bot className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold">AI Travel Chatbot</h3>
            <p className="text-xs text-slate-400">
              Remembers trip context · Solves delays, budgets & route changes
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowPrompt((p) => !p)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 cursor-pointer"
        >
          <FileText className="h-3.5 w-3.5 text-[#B58AFF]" />
          <span>{showPrompt ? 'Hide System Prompt' : 'View Chatbot Prompt'}</span>
        </button>
      </div>

      {/* Reusable Master System Prompt Panel */}
      {showPrompt && (
        <div className="border-b border-white/10 bg-[#080D20] p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-[#B58AFF]">
              Master ELITE TRAVELLERS Problem-Solver Chatbot Prompt
            </span>
            <button
              type="button"
              onClick={() => void handleCopyPrompt()}
              className="inline-flex items-center gap-1 rounded-lg bg-[#7138F5] px-2.5 py-1 text-xs font-medium text-white cursor-pointer"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Copied' : 'Copy Prompt'}</span>
            </button>
          </div>
          <pre className="max-h-48 overflow-y-auto whitespace-pre-wrap rounded-xl border border-white/10 bg-white/5 p-3 text-xs text-slate-300 font-sans">
            {ELITE_TRAVELLERS_CHATBOT_PROMPT}
          </pre>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 space-y-3 overflow-y-auto p-4 max-h-[380px] min-h-[260px]">
        {messages.map((msg, idx) => (
          <div
            key={`${msg.timestamp}-${idx}`}
            className={`flex gap-2.5 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            {msg.role === 'assistant' && (
              <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#7138F5]/30 text-[#B58AFF]">
                <Sparkles className="h-3.5 w-3.5" />
              </div>
            )}
            <div
              className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                msg.role === 'user'
                  ? 'bg-[#7138F5] text-white'
                  : 'border border-white/10 bg-white/5 text-slate-100'
              }`}
            >
              {msg.text}
            </div>
            {msg.role === 'user' && (
              <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/15 text-white">
                <User className="h-3.5 w-3.5" />
              </div>
            )}
          </div>
        ))}
        {loading && (
          <div className="flex items-center gap-2 text-xs text-slate-400 px-2">
            <Loader2 className="h-4 w-4 animate-spin text-[#B58AFF]" />
            <span>Coordinating travel agents...</span>
          </div>
        )}
        {error && (
          <div className="rounded-xl border border-rose-500/35 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
            {error}
          </div>
        )}
      </div>

      {/* Quick Suggestions */}
      <div className="flex flex-wrap gap-1.5 border-t border-white/10 px-4 py-2.5">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => void sendMessage(q)}
            className="rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 text-left text-[11px] leading-snug text-slate-300 hover:border-[#B58AFF]/45 hover:text-white cursor-pointer"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Input */}
      <form onSubmit={handleSubmit} className="flex items-center gap-2 border-t border-white/10 p-3">
        <input
          type="text"
          aria-label="Ask the AI Travel Chatbot"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about routes, INR budget, train/bus options, or itinerary changes..."
          className="flex-1 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm text-white placeholder:text-slate-400 focus:border-[#B58AFF] focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          aria-label="Send message to AI Travel Chatbot"
          className="purple-gradient-btn flex h-10 w-10 items-center justify-center rounded-xl text-white disabled:opacity-50 cursor-pointer"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
