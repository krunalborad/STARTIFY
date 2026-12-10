import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  GraduationCap,
  Sparkles,
  Send,
  Loader2,
  Trash2,
  X,
  CalendarDays,
  Download,
  RefreshCw,
  Plus,
} from "lucide-react";
import { toast } from "sonner";
import { SiteHeader, SiteFooter } from "@/components/site-chrome";

export const Route = createFileRoute("/mentors")({
  head: () => ({
    meta: [
      { title: "Mentors — STARTIFY" },
      { name: "description", content: "Ask an AI mentor anything about your startup, or book a session with a human mentor." },
      { property: "og:title", content: "Mentors — STARTIFY" },
      { property: "og:description", content: "Instant AI mentoring plus bookable sessions with founders, designers, engineers and marketers." },
    ],
  }),
  component: MentorsPage,
});

/* ---------------- Types & data ---------------- */

type Mentor = {
  id: string;
  initials: string;
  name: string;
  role: string;
  bio: string;
  tags: string[];
  slots: string[];
  sample?: boolean;
  mine?: boolean;
};

/** Sample mentors. Real mentors can add themselves with "Become a mentor". */
const SAMPLE_MENTORS: Mentor[] = [
  { id: "m-sarah", initials: "SC", name: "Sarah Chen", role: "Serial entrepreneur & angel investor", bio: "Example profile: has started several companies and backs early-stage founders. Good for fundraising and product strategy questions.", tags: ["Product Strategy", "Fundraising", "Market Analysis"], slots: ["Monday 10:00", "Wednesday 14:00", "Friday 11:00"], sample: true },
  { id: "m-james", initials: "JP", name: "James Park", role: "UX design lead", bio: "Example profile: leads design for consumer apps and loves user-centred product development.", tags: ["UI/UX Design", "User Research", "Prototyping"], slots: ["Tuesday 11:00", "Thursday 13:00"], sample: true },
  { id: "m-marcus", initials: "MJ", name: "Marcus Johnson", role: "CTO at a growth-stage company", bio: "Example profile: builds systems that serve millions of users. Good for architecture and hiring engineers.", tags: ["Technical Architecture", "Scaling", "AI/ML"], slots: ["Tuesday 09:00", "Thursday 15:00"], sample: true },
  { id: "m-priya", initials: "PS", name: "Priya Sharma", role: "Growth marketing expert", bio: "Example profile: has grown several consumer products from zero. Good for getting your first 1,000 users.", tags: ["Growth Hacking", "SEO", "Content Strategy", "Social Media"], slots: ["Monday 13:00", "Wednesday 10:00", "Friday 14:00"], sample: true },
  { id: "m-elena", initials: "ER", name: "Elena Rodriguez", role: "Startup lawyer & advisor", bio: "Example profile: helps startups with company structure and IP. General guidance only, not legal advice.", tags: ["Legal", "Fundraising", "IP Protection", "Incorporation"], slots: ["Monday 15:00", "Friday 09:00"], sample: true },
];

type Session = {
  id: string;
  mentorId: string;
  mentorName: string;
  topic: string;
  agenda: string;
  startsAt: number; // ms since epoch
  createdAt: number;
};

type ChatMessage = { role: "user" | "assistant"; content: string };
type StartupProfile = { description: string; industry: string; audience: string };

const TOPICS = [
  "Product & MVP",
  "Fundraising",
  "Marketing & growth",
  "Tech & hiring",
  "Legal basics",
  "Pitch feedback",
  "Something else",
];

const STARTERS = [
  "How do I find my first 10 customers?",
  "What should my MVP include, and what should I leave out?",
  "How much money should I ask for in my first round?",
  "How can I tell if my startup idea is actually good?",
];

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const TIMES = ["09:00", "10:00", "11:00", "14:00", "15:00", "16:00", "18:00"];

const CHAT_KEY = "sl_ai_mentor_chat";
const SESSIONS_KEY = "sl_mentor_sessions";
const MY_MENTOR_KEY = "sl_my_mentor";
const PROFILE_KEY = "sl_startup_profile";

/* ---------------- Helpers ---------------- */

function useStored<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) setValue(JSON.parse(raw) as T);
    } catch {
      /* ignore corrupted storage */
    }
  }, [key]);

  const set = useCallback(
    (next: T | ((prev: T) => T)) => {
      setValue((prev) => {
        const resolved = typeof next === "function" ? (next as (p: T) => T)(prev) : next;
        try {
          localStorage.setItem(key, JSON.stringify(resolved));
        } catch {
          /* ignore */
        }
        return resolved;
      });
    },
    [key],
  );

  return [value, set] as const;
}

const fieldClass =
  "w-full rounded-lg border bg-background px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring";

/** Last 12 messages, starting with a user message, with consecutive same-role messages merged. */
function toPayload(history: ChatMessage[]): ChatMessage[] {
  const recent = history.slice(-12);
  while (recent.length > 0 && recent[0]!.role === "assistant") recent.shift();
  const merged: ChatMessage[] = [];
  for (const m of recent) {
    const last = merged[merged.length - 1];
    if (last && last.role === m.role) last.content += `\n\n${m.content}`;
    else merged.push({ ...m });
  }
  return merged;
}

const formatWhen = (ts: number) =>
  new Date(ts).toLocaleString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

/** Turns "Monday 10:00" into real upcoming dates (next 14 days, at least an hour from now). */
function upcomingSlots(slots: string[], limit = 8): number[] {
  const now = Date.now();
  const out: number[] = [];
  for (let offset = 0; offset < 14; offset++) {
    const day = new Date();
    day.setDate(day.getDate() + offset);
    for (const slot of slots) {
      const [name, time] = slot.split(" ");
      if (!name || !time || WEEKDAYS[day.getDay()] !== name) continue;
      const [h, m] = time.split(":").map(Number);
      const d = new Date(day);
      d.setHours(h ?? 0, m ?? 0, 0, 0);
      if (d.getTime() > now + 60 * 60 * 1000) out.push(d.getTime());
    }
  }
  return out.sort((a, b) => a - b).slice(0, limit);
}

function downloadIcs(s: Session) {
  const fmt = (t: number) => new Date(t).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Startify//Mentor session//EN",
    "BEGIN:VEVENT",
    `UID:${s.id}@startify`,
    `DTSTAMP:${fmt(Date.now())}`,
    `DTSTART:${fmt(s.startsAt)}`,
    `DTEND:${fmt(s.startsAt + 30 * 60 * 1000)}`,
    `SUMMARY:Mentor session with ${s.mentorName}`,
    `DESCRIPTION:${s.topic}. ${s.agenda.replace(/\r?\n/g, " ")}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  const url = URL.createObjectURL(new Blob([lines.join("\r\n")], { type: "text/calendar" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "mentor-session.ics";
  a.click();
  URL.revokeObjectURL(url);
}

function Modal({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-foreground/40 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="my-auto w-full max-w-md rounded-lg border bg-card p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}

/* ---------------- Page ---------------- */

type Tab = "ai" | "human" | "sessions";

function MentorsPage() {
  const [tab, setTab] = useState<Tab>("ai");
  const [sessions] = useStored<Session[]>(SESSIONS_KEY, []);
  const upcoming = sessions.filter((s) => s.startsAt > Date.now()).length;

  const TABS: { id: Tab; label: string }[] = [
    { id: "ai", label: "AI Mentor" },
    { id: "human", label: "Human mentors" },
    { id: "sessions", label: `My sessions${upcoming ? ` (${upcoming})` : ""}` },
  ];

  return (
    <div className="bg-mesh min-h-screen font-sans text-foreground">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <Link to="/dashboard" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-primary">
          <ArrowLeft className="h-4 w-4" /> Back
        </Link>
        <div className="mt-6 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border bg-card px-3 py-1 text-xs font-semibold text-primary">
            <GraduationCap className="h-3.5 w-3.5" /> Mentors
          </span>
          <h1 className="font-display mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">
            Get <span className="text-gradient">Startup Guidance</span>
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-muted-foreground">
            Ask the AI mentor anything right now, or book time with a human mentor
          </p>
        </div>

        <div className="mt-8 flex flex-wrap justify-center gap-2">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              aria-pressed={tab === t.id}
              className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
                tab === t.id ? "bg-primary text-primary-foreground" : "border bg-card hover:bg-accent"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="mt-8">
          {tab === "ai" && <AIMentor />}
          {tab === "human" && <HumanMentors onBooked={() => setTab("sessions")} />}
          {tab === "sessions" && <MySessions onFind={() => setTab("human")} />}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

/* ---------------- AI Mentor ---------------- */

function AIMentor() {
  const [messages, setMessages] = useStored<ChatMessage[]>(CHAT_KEY, []);
  const [startup] = useStored<StartupProfile>(PROFILE_KEY, { description: "", industry: "", audience: "" });
  const [topic, setTopic] = useState(TOPICS[0]!);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [useContext, setUseContext] = useState(true);
  const endRef = useRef<HTMLDivElement>(null);

  const hasStartup = startup.description.trim().length > 0;

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, loading]);

  const ask = async (history: ChatMessage[]) => {
    setLoading(true);
    setFailed(false);
    try {
      const system =
        "You are an experienced, friendly startup mentor for people starting a startup, whatever their age or background. Give practical, specific, honest advice in plain language. " +
        "Keep answers under 180 words. Use short paragraphs or a few simple dashes, no headings. Be direct about weak spots instead of flattering. " +
        "Ask one clarifying question when the question is too vague to answer well. " +
        "For legal, tax or fundraising-terms questions give general guidance only and say a qualified professional should review specifics. " +
        `The current topic is: ${topic}.` +
        (useContext && hasStartup
          ? ` The founder is building: ${startup.description.trim()}${startup.industry ? ` (industry: ${startup.industry})` : ""}${startup.audience ? `; target customer: ${startup.audience}` : ""}.`
          : "");

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ system, messages: toPayload(history) }),
      });
      if (!res.ok) throw new Error((await res.text()) || "AI request failed");
      const reply = (await res.text()).trim();
      if (!reply) throw new Error("Empty reply");
      setMessages((m) => [...m, { role: "assistant" as const, content: reply }].slice(-40));
    } catch (err) {
      setFailed(true);
      toast.error(err instanceof Error && err.message ? err.message.slice(0, 120) : "The mentor could not answer");
    } finally {
      setLoading(false);
    }
  };

  const send = (text: string) => {
    const content = text.trim();
    if (!content || loading) return;
    const next = [...messages, { role: "user" as const, content }].slice(-40);
    setMessages(next);
    setInput("");
    void ask(next);
  };

  const retry = () => {
    if (loading || messages.length === 0) return;
    void ask(messages);
  };

  const clearChat = () => {
    setMessages([]);
    setFailed(false);
    toast.success("Conversation cleared");
  };

  return (
    <section className="mx-auto max-w-3xl rounded-lg border bg-card p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display flex items-center gap-2 text-lg font-bold">
          <Sparkles className="h-5 w-5 text-primary" /> Ask the AI Mentor
        </h2>
        {messages.length > 0 && (
          <button
            onClick={clearChat}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold hover:bg-accent"
          >
            <Trash2 className="h-3.5 w-3.5" /> New conversation
          </button>
        )}
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        Instant, practical guidance on your startup. This is an AI, not a human expert, and it is not professional legal
        or financial advice.
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        {TOPICS.map((t) => (
          <button
            key={t}
            onClick={() => setTopic(t)}
            aria-pressed={topic === t}
            className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
              topic === t ? "border-primary bg-primary text-primary-foreground" : "hover:bg-accent"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {hasStartup && (
        <label className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
          <input type="checkbox" checked={useContext} onChange={(e) => setUseContext(e.target.checked)} />
          Use my saved startup as context
        </label>
      )}

      <div
        className="mt-4 h-[26rem] overflow-y-auto rounded-lg border bg-background p-4"
        role="log"
        aria-live="polite"
        aria-label="Conversation with the AI mentor"
      >
        {messages.length === 0 && !loading ? (
          <div>
            <p className="text-sm text-muted-foreground">Not sure where to start? Try one of these:</p>
            <div className="mt-3 flex flex-col gap-2">
              {STARTERS.map((s) => (
                <button
                  key={s}
                  onClick={() => send(s)}
                  className="rounded-lg border px-3 py-2 text-left text-sm hover:bg-accent"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[85%] whitespace-pre-line rounded-2xl px-4 py-2.5 text-sm ${
                    m.role === "user" ? "bg-primary text-primary-foreground" : "border bg-card"
                  }`}
                >
                  {m.content}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="flex items-center gap-2 rounded-2xl border bg-card px-4 py-2.5 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" /> Thinking…
                </div>
              </div>
            )}
            {failed && !loading && (
              <div className="flex justify-start">
                <button
                  onClick={retry}
                  className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold hover:bg-accent"
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Try again
                </button>
              </div>
            )}
          </div>
        )}
        <div ref={endRef} />
      </div>

      <div className="mt-3 flex gap-2">
        <textarea
          rows={2}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send(input);
            }
          }}
          aria-label="Your question"
          placeholder="Ask about product, customers, funding, hiring… (Enter to send)"
          className={`flex-1 resize-none p-3 ${fieldClass}`}
        />
        <button
          onClick={() => send(input)}
          disabled={loading || !input.trim()}
          aria-label="Send"
          className="inline-flex w-12 items-center justify-center rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
        </button>
      </div>
    </section>
  );
}

/* ---------------- Human mentors ---------------- */

function HumanMentors({ onBooked }: { onBooked: () => void }) {
  const [mine, setMine] = useStored<Mentor | null>(MY_MENTOR_KEY, null);
  const [sessions, setSessions] = useStored<Session[]>(SESSIONS_KEY, []);
  const [topicFilter, setTopicFilter] = useState("All");
  const [booking, setBooking] = useState<Mentor | null>(null);
  const [becoming, setBecoming] = useState(false);

  const all = useMemo(() => (mine ? [mine, ...SAMPLE_MENTORS] : SAMPLE_MENTORS), [mine]);
  const tags = useMemo(() => ["All", ...Array.from(new Set(all.flatMap((m) => m.tags)))], [all]);
  const shown = all.filter((m) => topicFilter === "All" || m.tags.includes(topicFilter));

  const bookedCount = (id: string) => sessions.filter((s) => s.mentorId === id && s.startsAt > Date.now()).length;

  const book = (mentor: Mentor, startsAt: number, topic: string, agenda: string) => {
    setSessions((list) => [
      {
        id: `s-${Date.now()}`,
        mentorId: mentor.id,
        mentorName: mentor.name,
        topic,
        agenda,
        startsAt,
        createdAt: Date.now(),
      },
      ...list,
    ]);
    toast.success(`Session requested with ${mentor.name}`, { description: formatWhen(startsAt) });
    setBooking(null);
    onBooked();
  };

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            Topic
            <select
              value={topicFilter}
              onChange={(e) => setTopicFilter(e.target.value)}
              className={`h-10 w-auto ${fieldClass}`}
            >
              {tags.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
        </div>
        <button
          onClick={() => setBecoming(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold hover:bg-accent"
        >
          <Plus className="h-4 w-4" /> {mine ? "Edit my mentor profile" : "Become a mentor"}
        </button>
      </div>

      <p className="mt-3 text-xs text-muted-foreground">
        Mentors marked "Sample profile" are examples. Sessions and mentor profiles are saved on this device for now.
      </p>

      <div className="mt-5 grid gap-5 md:grid-cols-2">
        {shown.map((m) => (
          <article key={m.id} className="rounded-lg border bg-card p-6 shadow-sm">
            <div className="flex items-start gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
                {m.initials}
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-lg font-bold">
                  {m.name}
                  {m.mine && (
                    <span className="ml-2 rounded bg-accent px-1.5 py-0.5 text-[10px] font-semibold text-accent-foreground">
                      You
                    </span>
                  )}
                </h2>
                <p className="text-sm text-muted-foreground">{m.role}</p>
                {m.sample && (
                  <p className="mt-1 text-[11px] uppercase tracking-wide text-muted-foreground">Sample profile</p>
                )}
              </div>
            </div>
            <p className="mt-4 text-sm text-muted-foreground">{m.bio}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {m.tags.map((t) => (
                <span key={t} className="rounded-full bg-accent px-2.5 py-1 text-xs font-medium text-accent-foreground">
                  {t}
                </span>
              ))}
            </div>
            <p className="mt-4 text-xs text-muted-foreground">Weekly availability: {m.slots.join(", ")}</p>
            {m.mine ? (
              <button
                onClick={() => {
                  setMine(null);
                  toast.success("Your mentor profile was removed");
                }}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg border py-2.5 text-sm font-semibold text-destructive hover:bg-accent"
              >
                <Trash2 className="h-4 w-4" /> Remove my profile
              </button>
            ) : (
              <button
                onClick={() => setBooking(m)}
                className="mt-4 w-full rounded-lg bg-primary py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
              >
                {bookedCount(m.id) > 0 ? "Book another session" : "Book session"}
              </button>
            )}
          </article>
        ))}
        {shown.length === 0 && (
          <p className="col-span-full py-12 text-center text-sm text-muted-foreground">
            No mentors for this topic yet.
          </p>
        )}
      </div>

      {booking && (
        <BookingModal
          mentor={booking}
          taken={sessions.filter((s) => s.mentorId === booking.id).map((s) => s.startsAt)}
          onConfirm={(startsAt, topic, agenda) => book(booking, startsAt, topic, agenda)}
          onClose={() => setBooking(null)}
        />
      )}

      {becoming && (
        <BecomeMentorModal
          initial={mine}
          onSave={(m) => {
            setMine(m);
            setBecoming(false);
            toast.success("Your mentor profile is live");
          }}
          onClose={() => setBecoming(false)}
        />
      )}
    </section>
  );
}

function BookingModal({
  mentor,
  taken,
  onConfirm,
  onClose,
}: {
  mentor: Mentor;
  taken: number[];
  onConfirm: (startsAt: number, topic: string, agenda: string) => void;
  onClose: () => void;
}) {
  const slots = useMemo(() => upcomingSlots(mentor.slots), [mentor.slots]);
  const [slot, setSlot] = useState<number | null>(null);
  const [topic, setTopic] = useState(mentor.tags[0] ?? "General advice");
  const [agenda, setAgenda] = useState("");
  const [error, setError] = useState("");

  const submit = () => {
    if (slot === null) {
      setError("Pick a time slot.");
      return;
    }
    if (agenda.trim().length < 10) {
      setError("Tell the mentor what you want to discuss (at least 10 characters).");
      return;
    }
    onConfirm(slot, topic, agenda.trim());
  };

  return (
    <Modal onClose={onClose}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold">Book {mentor.name}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{mentor.role}</p>
        </div>
        <button onClick={onClose} aria-label="Close" className="rounded-lg border p-2 hover:bg-accent">
          <X className="h-4 w-4" />
        </button>
      </div>

      <p className="mt-4 text-xs font-medium text-muted-foreground">Choose a time (shown in your local time)</p>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        {slots.map((s) => {
          const isTaken = taken.includes(s);
          return (
            <button
              key={s}
              disabled={isTaken}
              onClick={() => {
                setSlot(s);
                setError("");
              }}
              className={`rounded-lg border px-3 py-2 text-left text-sm font-medium ${
                slot === s ? "border-primary bg-accent" : "hover:bg-accent"
              } disabled:cursor-not-allowed disabled:opacity-50`}
            >
              {formatWhen(s)}
              {isTaken && <span className="block text-[11px] text-muted-foreground">Already booked</span>}
            </button>
          );
        })}
        {slots.length === 0 && (
          <p className="col-span-full text-sm text-muted-foreground">No open slots in the next 2 weeks.</p>
        )}
      </div>

      <label className="mt-4 block text-xs font-medium text-muted-foreground">
        Topic
        <select value={topic} onChange={(e) => setTopic(e.target.value)} className={`mt-1 h-10 ${fieldClass}`}>
          {[...mentor.tags, "General advice"].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>

      <label className="mt-3 block text-xs font-medium text-muted-foreground">
        What do you want to discuss?
        <textarea
          rows={4}
          value={agenda}
          onChange={(e) => {
            setAgenda(e.target.value);
            setError("");
          }}
          placeholder="Share your startup in a sentence and the question you want help with."
          className={`mt-1 p-3 ${fieldClass}`}
        />
      </label>
      {error && <p className="mt-1 text-xs font-medium text-destructive">{error}</p>}

      <div className="mt-5 flex gap-2">
        <button
          onClick={submit}
          className="flex-1 rounded-lg bg-primary py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          Request session
        </button>
        <button onClick={onClose} className="rounded-lg border px-4 py-2.5 text-sm font-semibold hover:bg-accent">
          Cancel
        </button>
      </div>
    </Modal>
  );
}

function BecomeMentorModal({
  initial,
  onSave,
  onClose,
}: {
  initial: Mentor | null;
  onSave: (m: Mentor) => void;
  onClose: () => void;
}) {
  const initialDays = useMemo(
    () => Array.from(new Set((initial?.slots ?? []).map((s) => s.split(" ")[0]!))),
    [initial],
  );
  const [name, setName] = useState(initial?.name ?? "");
  const [role, setRole] = useState(initial?.role ?? "");
  const [bio, setBio] = useState(initial?.bio ?? "");
  const [tags, setTags] = useState(initial?.tags.join(", ") ?? "");
  const [days, setDays] = useState<string[]>(initialDays);
  const [time, setTime] = useState(initial?.slots[0]?.split(" ")[1] ?? "10:00");
  const [error, setError] = useState("");

  const toggleDay = (d: string) => setDays((l) => (l.includes(d) ? l.filter((x) => x !== d) : [...l, d]));

  const submit = () => {
    const tagList = tags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 6);
    if (name.trim().length < 2 || role.trim().length < 3 || bio.trim().length < 20 || tagList.length === 0 || days.length === 0) {
      setError("Add your name, role, a short bio (20+ characters), at least one topic and one day.");
      return;
    }
    onSave({
      id: "m-mine",
      initials:
        name
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map((w) => w[0]!.toUpperCase())
          .join("") || "?",
      name: name.trim(),
      role: role.trim(),
      bio: bio.trim(),
      tags: tagList,
      slots: WEEKDAYS.filter((d) => days.includes(d)).map((d) => `${d} ${time}`),
      mine: true,
    });
  };

  return (
    <Modal onClose={onClose}>
      <div className="flex items-start justify-between gap-3">
        <h2 className="font-display text-xl font-bold">{initial ? "Edit mentor profile" : "Become a mentor"}</h2>
        <button onClick={onClose} aria-label="Close" className="rounded-lg border p-2 hover:bg-accent">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-4 space-y-3">
        <label className="block text-xs font-medium text-muted-foreground">
          Your name
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} className={`mt-1 h-10 ${fieldClass}`} />
        </label>
        <label className="block text-xs font-medium text-muted-foreground">
          Your role
          <input
            value={role}
            onChange={(e) => setRole(e.target.value)}
            placeholder="e.g. Full-stack developer and founder"
            maxLength={60}
            className={`mt-1 h-10 ${fieldClass}`}
          />
        </label>
        <label className="block text-xs font-medium text-muted-foreground">
          How can you help?
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            maxLength={240}
            className={`mt-1 p-3 ${fieldClass}`}
          />
        </label>
        <label className="block text-xs font-medium text-muted-foreground">
          Topics (separate with commas)
          <input
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder="e.g. Product Strategy, UI/UX Design"
            className={`mt-1 h-10 ${fieldClass}`}
          />
        </label>
        <div>
          <p className="text-xs font-medium text-muted-foreground">Days you are available</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {WEEKDAYS.map((d) => (
              <button
                key={d}
                type="button"
                aria-pressed={days.includes(d)}
                onClick={() => toggleDay(d)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                  days.includes(d) ? "border-primary bg-primary text-primary-foreground" : "hover:bg-accent"
                }`}
              >
                {d.slice(0, 3)}
              </button>
            ))}
          </div>
        </div>
        <label className="block text-xs font-medium text-muted-foreground">
          Usual start time
          <select value={time} onChange={(e) => setTime(e.target.value)} className={`mt-1 h-10 ${fieldClass}`}>
            {TIMES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        {error && <p className="text-xs font-medium text-destructive">{error}</p>}
      </div>

      <div className="mt-5 flex gap-2">
        <button
          onClick={submit}
          className="flex-1 rounded-lg bg-primary py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          Save profile
        </button>
        <button onClick={onClose} className="rounded-lg border px-4 py-2.5 text-sm font-semibold hover:bg-accent">
          Cancel
        </button>
      </div>
    </Modal>
  );
}

/* ---------------- My sessions ---------------- */

function MySessions({ onFind }: { onFind: () => void }) {
  const [sessions, setSessions] = useStored<Session[]>(SESSIONS_KEY, []);
  const now = Date.now();
  const sorted = [...sessions].sort((a, b) => a.startsAt - b.startsAt);
  const upcoming = sorted.filter((s) => s.startsAt > now);
  const past = sorted.filter((s) => s.startsAt <= now).reverse();

  const cancel = (s: Session) => {
    setSessions((list) => list.filter((x) => x.id !== s.id));
    toast.success(`Session with ${s.mentorName} cancelled`);
  };

  const row = (s: Session, isPast: boolean) => (
    <li key={s.id} className="flex flex-wrap items-start gap-4 py-4">
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{s.mentorName}</p>
        <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted-foreground">
          <CalendarDays className="h-4 w-4" /> {formatWhen(s.startsAt)}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          <span className="font-semibold text-foreground">{s.topic}.</span> {s.agenda}
        </p>
        <p className="mt-1 text-[11px] uppercase tracking-wide text-muted-foreground">
          {isPast ? "Completed" : "Requested"}
        </p>
      </div>
      {!isPast && (
        <div className="flex gap-2">
          <button
            onClick={() => downloadIcs(s)}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold hover:bg-accent"
          >
            <Download className="h-3.5 w-3.5" /> Add to calendar
          </button>
          <button
            onClick={() => cancel(s)}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold text-destructive hover:bg-accent"
          >
            <X className="h-3.5 w-3.5" /> Cancel
          </button>
        </div>
      )}
    </li>
  );

  return (
    <section className="mx-auto max-w-3xl rounded-lg border bg-card p-6 shadow-sm">
      <h2 className="font-display text-lg font-bold">My sessions</h2>
      {sessions.length === 0 ? (
        <div className="mt-4 text-center">
          <p className="text-sm text-muted-foreground">You have not booked a session yet.</p>
          <button
            onClick={onFind}
            className="mt-4 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
          >
            Find a mentor
          </button>
        </div>
      ) : (
        <>
          <h3 className="mt-4 text-sm font-semibold">Upcoming ({upcoming.length})</h3>
          {upcoming.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">No upcoming sessions.</p>
          ) : (
            <ul className="divide-y">{upcoming.map((s) => row(s, false))}</ul>
          )}
          {past.length > 0 && (
            <>
              <h3 className="mt-6 text-sm font-semibold">Past ({past.length})</h3>
              <ul className="divide-y">{past.map((s) => row(s, true))}</ul>
            </>
          )}
          <p className="mt-6 border-t pt-3 text-xs text-muted-foreground">
            Sessions are requests saved on this device. A mentor confirmation and meeting link will need a shared
            database and notifications.
          </p>
        </>
      )}
    </section>
  );
}