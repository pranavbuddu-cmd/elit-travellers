import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Users,
  Plus,
  LogIn,
  Copy,
  Check,
  Send,
  Bot,
  Vote,
  Image as ImageIcon,
  Loader2,
  Sparkles,
} from 'lucide-react';
import type { AuthUser } from '../types';
import { formatCurrency } from '../utils/travelLogic';

interface GroupMember {
  userId: string;
  name: string;
  avatarColor: string;
  likes: string[];
  dislikes: string[];
  budgetPreference: number;
  role: 'admin' | 'member';
}

interface GroupPoll {
  id: string;
  question: string;
  category: string;
  createdBy: string;
  options: Array<{ id: string; label: string; votes: string[] }>;
}

interface GroupMessage {
  id: string;
  senderId: string;
  senderName: string;
  isAi: boolean;
  text: string;
  imageUrl?: string;
  timestamp: string;
}

interface TravelGroup {
  id: string;
  name: string;
  inviteCode: string;
  destination: string;
  currency: 'INR' | 'USD';
  members: GroupMember[];
  messages: GroupMessage[];
  polls: GroupPoll[];
}

export function GroupChatView({ user }: { user: AuthUser | null }) {
  const [groups, setGroups] = useState<TravelGroup[]>([]);
  const [activeGroupId, setActiveGroupId] = useState<string>('');
  const [memberId, setMemberId] = useState<string>(() => user?.id || 'guest-member');
  const [memberName, setMemberName] = useState<string>(() => user?.name || 'Traveller');

  const [chatText, setChatText] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [showImageInput, setShowImageInput] = useState(false);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupDest, setNewGroupDest] = useState('Goa, India');
  const [newGroupBudget, setNewGroupBudget] = useState(15000);
  const [newGroupLikes, setNewGroupLikes] = useState('Beaches, Adventure, Street Food');

  const [joinCode, setJoinCode] = useState('');
  const [showPollForm, setShowPollForm] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptionsRaw, setPollOptionsRaw] = useState('Beach Cottages, Budget Hostels, Heritage Stay');

  const [copiedCode, setCopiedCode] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    if (user) {
      setMemberId(user.id);
      setMemberName(user.name);
    }
  }, [user]);

  useEffect(() => {
    fetch('/api/groups')
      .then((r) => r.json())
      .then((data: { groups?: TravelGroup[] }) => {
        if (data.groups && data.groups.length > 0) {
          setGroups(data.groups);
          setActiveGroupId((prev) => prev || data.groups![0].id);
        }
      })
      .catch(() => setError('Failed to load travel groups.'));
  }, []);

  const activeGroup = groups.find((g) => g.id === activeGroupId) || null;

  // Real-time WebSocket connection for active group
  useEffect(() => {
    if (!activeGroupId) return;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'group:join', groupId: activeGroupId }));
    };

    ws.onmessage = (ev) => {
      try {
        const payload = JSON.parse(ev.data) as {
          type: string;
          group?: TravelGroup;
          message?: GroupMessage;
        };
        if (payload.type === 'group:sync' && payload.group) {
          setGroups((prev) =>
            prev.map((g) => (g.id === payload.group!.id ? payload.group! : g))
          );
        } else if (payload.type === 'chat:message' && payload.message) {
          setGroups((prev) =>
            prev.map((g) => {
              if (g.id !== activeGroupId) return g;
              if (g.messages.some((m) => m.id === payload.message!.id)) return g;
              return { ...g, messages: [...g.messages, payload.message!] };
            })
          );
        }
      } catch {
        // Ignore non-JSON frames
      }
    };

    return () => {
      ws.close();
    };
  }, [activeGroupId]);

  const handleCreateGroup = async (e: FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim() || !newGroupDest.trim()) return;
    setError(null);
    try {
      const res = await fetch('/api/groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newGroupName,
          destination: newGroupDest,
          creatorName: memberName,
          budgetPreference: newGroupBudget,
          likes: newGroupLikes.split(',').map((s) => s.trim()).filter(Boolean),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not create group.');
      setGroups((prev) => [data.group, ...prev]);
      setActiveGroupId(data.group.id);
      if (data.memberId) setMemberId(data.memberId);
      setNewGroupName('');
      setShowCreateForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Group creation failed.');
    }
  };

  const handleJoinGroup = async (e: FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setError(null);
    try {
      const res = await fetch('/api/groups/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inviteCode: joinCode,
          memberName,
          budgetPreference: 15000,
          likes: ['Sightseeing', 'Food'],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not join group.');
      setGroups((prev) => {
        const exists = prev.some((g) => g.id === data.group.id);
        return exists
          ? prev.map((g) => (g.id === data.group.id ? data.group : g))
          : [data.group, ...prev];
      });
      setActiveGroupId(data.group.id);
      if (data.memberId) setMemberId(data.memberId);
      setJoinCode('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid invite code.');
    }
  };

  const handleSendMessage = (e: FormEvent) => {
    e.preventDefault();
    if (!chatText.trim() || !activeGroup) return;
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'chat:message',
          groupId: activeGroup.id,
          senderId: memberId,
          senderName: memberName,
          text: chatText.trim(),
          imageUrl: imageUrl.trim() || undefined,
        })
      );
      setChatText('');
      setImageUrl('');
      setShowImageInput(false);
    }
  };

  const handleAskGroupAi = async (customPrompt?: string) => {
    if (!activeGroup || aiLoading) return;
    setAiLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/groups/${activeGroup.id}/ai-assist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: customPrompt }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Group AI analysis failed.');
      setGroups((prev) => prev.map((g) => (g.id === activeGroup.id ? data.group : g)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Group AI could not respond.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleCreatePoll = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeGroup || !pollQuestion.trim()) return;
    const opts = pollOptionsRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (opts.length < 2) {
      setError('Enter at least 2 comma-separated poll options.');
      return;
    }
    const res = await fetch(`/api/groups/${activeGroup.id}/polls`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: pollQuestion,
        category: 'activity',
        options: opts,
        createdBy: memberName,
      }),
    });
    const data = await res.json();
    if (res.ok && data.group) {
      setGroups((prev) => prev.map((g) => (g.id === activeGroup.id ? data.group : g)));
      setPollQuestion('');
      setShowPollForm(false);
    }
  };

  const handleVote = async (pollId: string, optionId: string) => {
    if (!activeGroup) return;
    const res = await fetch(`/api/groups/${activeGroup.id}/polls/${pollId}/vote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ optionId, voterId: memberId }),
    });
    const data = await res.json();
    if (res.ok && data.group) {
      setGroups((prev) => prev.map((g) => (g.id === activeGroup.id ? data.group : g)));
    }
  };

  const copyInvite = async () => {
    if (!activeGroup) return;
    await navigator.clipboard.writeText(
      `Join my ELITE TRAVELLERS group "${activeGroup.name}" with invite code: ${activeGroup.inviteCode}`
    );
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  return (
    <div className="mx-auto max-w-[1340px] px-5 py-8 md:px-10 text-white space-y-6">
      {/* Header & Group Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold flex items-center gap-2.5">
            <Users className="h-7 w-7 text-[#B58AFF]" />
            <span>Group Travel & Real-Time Team Chat</span>
          </h1>
          <p className="mt-1 text-sm text-slate-300">
            Create travel squads, share invite codes, vote on hotels & spots, and let the AI Group
            Agent resolve conflicting preferences.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <form onSubmit={(e) => void handleJoinGroup(e)} className="flex items-center gap-2">
            <input
              type="text"
              aria-label="Enter invite code"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value)}
              placeholder="Invite code (e.g. ELITE-GOA4)"
              className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs text-white placeholder:text-slate-400 focus:border-[#B58AFF] focus:outline-none"
            />
            <button
              type="submit"
              className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold hover:bg-white/10 cursor-pointer"
            >
              <LogIn className="h-3.5 w-3.5 text-[#B58AFF]" />
              <span>Join</span>
            </button>
          </form>

          <button
            type="button"
            onClick={() => setShowCreateForm((s) => !s)}
            className="purple-gradient-btn flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>New Travel Group</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {/* Create Group Modal/Drawer */}
      {showCreateForm && (
        <form
          onSubmit={(e) => void handleCreateGroup(e)}
          className="grid gap-4 rounded-3xl border border-[#B58AFF]/35 bg-[#12193B]/95 p-5 sm:grid-cols-2 lg:grid-cols-5 items-end"
        >
          <div>
            <label className="mb-1 block text-xs text-slate-300">Group Name</label>
            <input
              type="text"
              required
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
              placeholder="College Goa Gang"
              className="w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-300">Destination</label>
            <input
              type="text"
              required
              value={newGroupDest}
              onChange={(e) => setNewGroupDest(e.target.value)}
              placeholder="Goa, India"
              className="w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-300">Your Per-Person Budget</label>
            <input
              type="number"
              value={newGroupBudget}
              onChange={(e) => setNewGroupBudget(Number(e.target.value) || 10000)}
              className="w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm font-mono-nums text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-300">Your Likes</label>
            <input
              type="text"
              value={newGroupLikes}
              onChange={(e) => setNewGroupLikes(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm text-white"
            />
          </div>
          <button
            type="submit"
            className="purple-gradient-btn rounded-xl py-2.5 px-4 text-sm font-semibold text-white cursor-pointer"
          >
            Create Squad
          </button>
        </form>
      )}

      {/* Main 3-Column Workspace */}
      <div className="grid gap-6 lg:grid-cols-[260px_1fr_320px]">
        {/* Left: My Groups + Active Group Members */}
        <div className="space-y-4">
          <div className="rounded-3xl border border-white/15 bg-[#0D132E]/90 p-4 space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Your Travel Groups
            </div>
            {groups.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setActiveGroupId(g.id)}
                className={`w-full rounded-2xl p-3 text-left transition-colors cursor-pointer ${
                  g.id === activeGroupId
                    ? 'bg-[#7138F5]/25 border border-[#B58AFF]/50 text-white'
                    : 'bg-white/5 border border-transparent text-slate-300 hover:bg-white/10'
                }`}
              >
                <div className="font-semibold text-sm truncate">{g.name}</div>
                <div className="text-xs text-slate-400 mt-0.5">
                  {g.destination} · {g.members.length} members
                </div>
              </button>
            ))}
          </div>

          {activeGroup && (
            <div className="rounded-3xl border border-white/15 bg-[#0D132E]/90 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Members & Budgets
                </span>
                <button
                  type="button"
                  onClick={() => void copyInvite()}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#7138F5]/20 px-2.5 py-1 text-xs font-mono-nums font-semibold text-[#C8B2FF] hover:bg-[#7138F5]/35 cursor-pointer"
                >
                  {copiedCode ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  <span>{activeGroup.inviteCode}</span>
                </button>
              </div>
              <div className="space-y-2.5">
                {activeGroup.members.map((m) => (
                  <div
                    key={m.userId}
                    className="rounded-2xl border border-white/10 bg-white/5 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between font-semibold">
                      <span className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: m.avatarColor }}
                        />
                        {m.name}
                      </span>
                      <span className="font-mono-nums text-emerald-300">
                        {formatCurrency(m.budgetPreference, activeGroup.currency)}
                      </span>
                    </div>
                    <div className="mt-1 text-slate-400">
                      Likes: {m.likes.join(', ') || 'Flexible'}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Center: Real-time WebSocket Group Chat + AI Assistant */}
        {activeGroup && (
          <div className="flex flex-col rounded-3xl border border-white/15 bg-[#0D132E]/90 overflow-hidden shadow-xl min-h-[540px]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4 bg-[#12193B]/75">
              <div>
                <h2 className="font-display text-lg font-bold">{activeGroup.name}</h2>
                <p className="text-xs text-slate-400">
                  Real-time WebSocket room · Destination: {activeGroup.destination}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleAskGroupAi()}
                disabled={aiLoading}
                className="purple-gradient-btn flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
              >
                {aiLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Bot className="h-3.5 w-3.5" />
                )}
                <span>Analyze Squad & Suggest Plan</span>
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-5 max-h-[420px]">
              {activeGroup.messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${
                    m.senderId === memberId ? 'items-end' : 'items-start'
                  }`}
                >
                  <div className="mb-1 flex items-center gap-1.5 text-[11px] text-slate-400">
                    {m.isAi && <Sparkles className="h-3 w-3 text-[#B58AFF]" />}
                    <span className={m.isAi ? 'font-semibold text-[#C8B2FF]' : ''}>
                      {m.senderName}
                    </span>
                  </div>
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                      m.isAi
                        ? 'border border-[#B58AFF]/35 bg-[#7138F5]/20 text-slate-100'
                        : m.senderId === memberId
                        ? 'bg-[#7138F5] text-white'
                        : 'border border-white/10 bg-white/5 text-slate-100'
                    }`}
                  >
                    {m.text}
                    {m.imageUrl && (
                      <img
                        src={m.imageUrl}
                        alt="Shared travel inspiration"
                        referrerPolicy="no-referrer"
                        className="mt-2 max-h-48 rounded-xl object-cover"
                      />
                    )}
                  </div>
                </div>
              ))}
            </div>

            {showImageInput && (
              <div className="border-t border-white/10 bg-[#080D20] px-4 py-2">
                <input
                  type="url"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="Paste an image URL to share with the squad..."
                  className="w-full rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-white"
                />
              </div>
            )}

            <form
              onSubmit={handleSendMessage}
              className="flex items-center gap-2 border-t border-white/10 p-3"
            >
              <button
                type="button"
                onClick={() => setShowImageInput((s) => !s)}
                aria-label="Attach image URL"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-300 hover:text-white cursor-pointer"
              >
                <ImageIcon className="h-4 w-4" />
              </button>
              <input
                type="text"
                aria-label="Group chat message"
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Share likes, budget, or message the group..."
                className="flex-1 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm text-white placeholder:text-slate-400 focus:border-[#B58AFF] focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Send group message"
                className="purple-gradient-btn flex h-10 w-10 items-center justify-center rounded-xl text-white cursor-pointer"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        )}

        {/* Right: Group Polls & Voting */}
        {activeGroup && (
          <div className="rounded-3xl border border-white/15 bg-[#0D132E]/90 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold flex items-center gap-2">
                <Vote className="h-4 w-4 text-[#B58AFF]" />
                <span>Squad Voting Polls</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowPollForm((s) => !s)}
                className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-medium hover:bg-white/10 cursor-pointer"
              >
                + Poll
              </button>
            </div>

            {showPollForm && (
              <form onSubmit={(e) => void handleCreatePoll(e)} className="space-y-2.5 rounded-2xl border border-white/10 bg-white/5 p-3">
                <input
                  type="text"
                  required
                  value={pollQuestion}
                  onChange={(e) => setPollQuestion(e.target.value)}
                  placeholder="Poll question (e.g. Best beach activity?)"
                  className="w-full rounded-xl border border-white/15 bg-[#080D20] px-3 py-2 text-xs text-white"
                />
                <input
                  type="text"
                  value={pollOptionsRaw}
                  onChange={(e) => setPollOptionsRaw(e.target.value)}
                  placeholder="Options separated by commas"
                  className="w-full rounded-xl border border-white/15 bg-[#080D20] px-3 py-2 text-xs text-white"
                />
                <button
                  type="submit"
                  className="purple-gradient-btn w-full rounded-xl py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  Launch Poll
                </button>
              </form>
            )}

            <div className="space-y-3">
              {activeGroup.polls.map((poll) => {
                const totalVotes = poll.options.reduce((acc, o) => acc + o.votes.length, 0);
                return (
                  <div
                    key={poll.id}
                    className="rounded-2xl border border-white/10 bg-white/5 p-3.5 space-y-2.5"
                  >
                    <div className="text-xs font-semibold text-white">{poll.question}</div>
                    <div className="space-y-2">
                      {poll.options.map((opt) => {
                        const pct = totalVotes > 0 ? Math.round((opt.votes.length / totalVotes) * 100) : 0;
                        const votedByMe = opt.votes.includes(memberId);
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => void handleVote(poll.id, opt.id)}
                            className={`w-full rounded-xl border p-2.5 text-left text-xs transition-colors cursor-pointer ${
                              votedByMe
                                ? 'border-[#B58AFF] bg-[#7138F5]/25 text-white'
                                : 'border-white/10 bg-[#080D20]/60 text-slate-300 hover:border-white/30'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span>{opt.label}</span>
                              <span className="font-mono-nums font-semibold">
                                {opt.votes.length} ({pct}%)
                              </span>
                            </div>
                            <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-white/10">
                              <div
                                className="h-full rounded-full bg-[#B58AFF]"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
