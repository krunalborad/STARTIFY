import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Trophy,
  Flame,
  Target,
  Award,
  CheckCircle2,
  Circle,
  Lightbulb,
  Search,
  Wrench,
  Users,
  Rocket,
  TrendingUp,
  Star,
  Sparkles,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { SiteHeader, SiteFooter, useStoredUser } from "@/components/site-chrome";

export const Route = createFileRoute("/progress")({
  head: () => ({
    meta: [
      { title: "Your Progress — STARTIFY" },
      { name: "description", content: "Track every stage of your startup from idea to scaling with milestones, XP, streaks and achievements." },
      { property: "og:title", content: "Your Progress — STARTIFY" },
      { property: "og:description", content: "Stage-by-stage milestones, XP, levels and achievements for your founder journey." },
    ],
  }),
  component: ProgressPage,
});

/* ---------------- Milestones ---------------- */

type Milestone = { id: string; title: string; hint: string; xp: number; target?: number; unit?: string };
type Stage = { key: string; label: string; icon: React.ElementType; blurb: string; milestones: Milestone[] };

const STAGES: Stage[] = [
  {
    key: "idea",
    label: "Idea",
    icon: Lightbulb,
    blurb: "Define your problem and solution",
    milestones: [
      { id: "idea-1", title: "Problem statement defined", hint: "One sentence: who hurts, and how badly.", xp: 40 },
      { id: "idea-2", title: "Solution hypothesis created", hint: "How you solve it, in plain language.", xp: 40 },
      { id: "idea-3", title: "Target audience identified", hint: "Name the first 100 people you'd serve.", xp: 50 },
      { id: "idea-4", title: "Competitor research done", hint: "List 5 alternatives and why you're different.", xp: 50 },
      { id: "idea-5", title: "Idea shared for feedback", hint: "Post it publicly and collect reactions.", xp: 30 },
    ],
  },
  {
    key: "validation",
    label: "Validation",
    icon: Search,
    blurb: "Prove people actually want this",
    milestones: [
      { id: "val-1", title: "Customer interviews", hint: "Ask about their problem, never pitch.", xp: 90, target: 10, unit: "interviews" },
      { id: "val-2", title: "Landing page live", hint: "Clear promise, one call to action.", xp: 60 },
      { id: "val-3", title: "Waitlist signups", hint: "Real emails from real strangers.", xp: 100, target: 50, unit: "signups" },
      { id: "val-4", title: "Pricing hypothesis tested", hint: "Would they pay? How much?", xp: 70 },
      { id: "val-5", title: "Market size estimated", hint: "Bottom-up, not a big-number slide.", xp: 50 },
    ],
  },
  {
    key: "prototype",
    label: "Prototype",
    icon: Wrench,
    blurb: "Build the smallest thing that works",
    milestones: [
      { id: "pro-1", title: "Core user flow mapped", hint: "From landing to the aha moment.", xp: 50 },
      { id: "pro-2", title: "Wireframes complete", hint: "Every screen the flow needs.", xp: 60 },
      { id: "pro-3", title: "Clickable prototype", hint: "Testable without writing a backend.", xp: 90 },
      { id: "pro-4", title: "Usability tests run", hint: "Watch people use it silently.", xp: 80, target: 5, unit: "tests" },
      { id: "pro-5", title: "MVP scope frozen", hint: "Cut everything that isn't the core.", xp: 60 },
    ],
  },
  {
    key: "beta",
    label: "Beta",
    icon: Users,
    blurb: "Put it in real hands",
    milestones: [
      { id: "beta-1", title: "Beta users onboarded", hint: "Onboard each one personally.", xp: 100, target: 10, unit: "users" },
      { id: "beta-2", title: "Feedback loop running", hint: "Weekly cadence: ship, ask, repeat.", xp: 70 },
      { id: "beta-3", title: "Critical bugs cleared", hint: "Nothing blocking the core flow.", xp: 60 },
      { id: "beta-4", title: "Retention measured", hint: "Do they come back in week two?", xp: 90 },
      { id: "beta-5", title: "Testimonial collected", hint: "One real quote from a happy user.", xp: 50 },
    ],
  },
  {
    key: "launch",
    label: "Launch",
    icon: Rocket,
    blurb: "Go public with confidence",
    milestones: [
      { id: "lau-1", title: "Launch assets ready", hint: "Demo video, screenshots, one-liner.", xp: 70 },
      { id: "lau-2", title: "Pitch published to StartupTV", hint: "Show the product, not the slides.", xp: 80 },
      { id: "lau-3", title: "Public launch day done", hint: "Communities, socials, newsletters.", xp: 110 },
      { id: "lau-4", title: "First paying customer", hint: "The first dollar changes everything.", xp: 150 },
      { id: "lau-5", title: "Analytics instrumented", hint: "Know which channel actually works.", xp: 60 },
    ],
  },
  {
    key: "scaling",
    label: "Scaling",
    icon: TrendingUp,
    blurb: "Turn traction into a company",
    milestones: [
      { id: "sca-1", title: "Repeatable growth channel", hint: "One channel that works twice.", xp: 130 },
      { id: "sca-2", title: "Active users", hint: "Active, not signed up.", xp: 140, target: 100, unit: "users" },
      { id: "sca-3", title: "Unit economics positive", hint: "Cost to acquire below value earned.", xp: 130 },
      { id: "sca-4", title: "First hire or co-founder", hint: "Bring in the skill you lack.", xp: 110 },
      { id: "sca-5", title: "Fundraising or profitability plan", hint: "Pick a path and commit.", xp: 120 },
    ],
  },
];

const ALL_MILESTONES = STAGES.flatMap((s) => s.milestones);
const TOTAL_XP = ALL_MILESTONES.reduce((sum, m) => sum + m.xp, 0);

const LEVELS = [
  { level: 1, title: "Dreamer", at: 0, desc: "Captured your first idea" },
  { level: 2, title: "Explorer", at: 300, desc: "Validated the problem with real users" },
  { level: 3, title: "Builder", at: 700, desc: "Shipping your MVP" },
  { level: 4, title: "Operator", at: 1200, desc: "First 100 active users" },
  { level: 5, title: "Founder", at: 1800, desc: "Revenue, team and traction" },
];

/** Where each milestone can be worked on inside Startify. */
type ActionKind = "pitch" | "validate" | "discover" | "cofounders" | "mentors" | "tv";
const ACTIONS: Record<string, ActionKind> = {
  "idea-1": "pitch",
  "idea-2": "pitch",
  "idea-3": "validate",
  "idea-4": "validate",
  "idea-5": "discover",
  "val-1": "mentors",
  "val-3": "discover",
  "val-5": "pitch",
  "beta-1": "discover",
  "lau-2": "tv",
  "sca-4": "cofounders",
  "sca-5": "mentors",
};

const ACTION_LABELS: Record<ActionKind, string> = {
  pitch: "Open Pitch Builder",
  validate: "Open Validate",
  discover: "Open Discover",
  cofounders: "Find a co-founder",
  mentors: "Ask a mentor",
  tv: "Open StartupTV",
};

function ActionLink({ kind, className }: { kind: ActionKind; className: string }) {
  const label = ACTION_LABELS[kind];
  switch (kind) {
    case "pitch":
      return <Link to="/tools" search={{ tab: "pitch" }} className={className}>{label}</Link>;
    case "validate":
      return <Link to="/validate" className={className}>{label}</Link>;
    case "discover":
      return <Link to="/discover" className={className}>{label}</Link>;
    case "cofounders":
      return <Link to="/co-founders" className={className}>{label}</Link>;
    case "mentors":
      return <Link to="/mentors" className={className}>{label}</Link>;
    case "tv":
      return <Link to="/startup-tv" className={className}>{label}</Link>;
  }
}

/* ---------------- Types & storage ---------------- */

type Prog = {
  done: Record<string, { at: number }>;
  counts: Record<string, number>;
  notes: Record<string, string>;
  focus: string[];
};
const EMPTY_PROG: Prog = { done: {}, counts: {}, notes: {}, focus: [] };

type StartupProfile = { description: string; industry: string; audience: string };
type ValidationRec = {
  title: string;
  customer?: string;
  at: number;
  analysis?: { competitors?: unknown[] };
};
type UserStartup = { name: string; createdAt?: number };
type OutreachRec = { kind: string; at?: number };
type SessionRec = { createdAt?: number };
type PitchRec = { mine?: boolean; startupName?: string; createdAt?: number };

type Data = {
  names: string[];
  profile: StartupProfile;
  deck: Record<string, string>;
  validations: ValidationRec[];
  userStartups: UserStartup[];
  outbox: OutreachRec[];
  sessions: SessionRec[];
  pitches: PitchRec[];
  progressDays: string[];
};

const FALLBACK_NAME = "My Startup";
const PROGRESS_KEY = (name: string) => `sl_progress2_${name}`;

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore */
  }
}

const dayKey = (ts: number) => new Date(ts).toLocaleDateString("en-CA");

function loadProgress(name: string): Prog {
  const next = read<Prog | null>(PROGRESS_KEY(name), null);
  if (next) return { ...EMPTY_PROG, ...next };
  // Older versions of this page saved a plain list of milestone ids.
  const legacy = read<string[] | null>(`sl_progress_${name}`, null);
  if (Array.isArray(legacy)) {
    const now = Date.now();
    return { ...EMPTY_PROG, done: Object.fromEntries(legacy.map((id) => [id, { at: now }])) };
  }
  return EMPTY_PROG;
}

function loadData(): Data {
  const userStartups = read<UserStartup[]>("sl_user_startups", []);
  const legacy = read<{ name: string }[]>("sl_startups", []);
  const extra = read<string[]>("sl_progress_startups", []);
  const names = Array.from(
    new Set([...userStartups.map((s) => s.name), ...legacy.map((s) => s.name), ...extra].filter(Boolean)),
  );
  const hasFallbackProgress =
    read<Prog | null>(PROGRESS_KEY(FALLBACK_NAME), null) !== null ||
    read<string[] | null>(`sl_progress_${FALLBACK_NAME}`, null) !== null;
  if (names.length === 0 || hasFallbackProgress) {
    if (!names.includes(FALLBACK_NAME)) names.push(FALLBACK_NAME);
  }

  const progressDays: string[] = [];
  for (const n of names) {
    const p = loadProgress(n);
    for (const d of Object.values(p.done)) progressDays.push(dayKey(d.at));
  }

  return {
    names,
    profile: read<StartupProfile>("sl_startup_profile", { description: "", industry: "", audience: "" }),
    deck: read<Record<string, string>>("sl_pitch_deck", {}),
    validations: read<ValidationRec[]>("sl_validations", []),
    userStartups,
    outbox: read<OutreachRec[]>("sl_cf_outbox", []),
    sessions: read<SessionRec[]>("sl_mentor_sessions", []),
    pitches: read<PitchRec[]>("sl_pitches2", []),
    progressDays,
  };
}

/** Milestones that complete themselves from what the founder did in other Startify features. */
function detect(active: string, d: Data): Record<string, string> {
  const out: Record<string, string> = {};
  const activeLower = active.toLowerCase();

  const desc = d.profile.description.trim();
  const colon = desc.indexOf(":");
  const owner = colon > 0 && colon < 60 ? desc.slice(0, colon).trim().toLowerCase() : null;
  const pitchApplies = owner === null ? d.names.length <= 1 : owner === activeLower;

  const slide = (id: string) => (d.deck[id] ?? "").trim().length >= 50;
  if (pitchApplies) {
    if (slide("problem")) out["idea-1"] = "From your Pitch Builder";
    if (slide("solution")) out["idea-2"] = "From your Pitch Builder";
    if (slide("market")) out["val-5"] = "From your Pitch Builder";
    if (d.profile.audience.trim()) out["idea-3"] = "From your startup profile";
  }

  const mine = d.validations.filter((v) => v.title.toLowerCase() === activeLower || active === FALLBACK_NAME);
  if (mine.some((v) => (v.customer ?? "").trim())) out["idea-3"] = "From your validation";
  if (mine.some((v) => (v.analysis?.competitors?.length ?? 0) > 0)) out["idea-4"] = "From your validation";

  if (d.userStartups.some((s) => s.name.toLowerCase() === activeLower)) out["idea-5"] = "Published on Discover";

  const pitched = d.pitches.some(
    (p) => p.mine && ((p.startupName ?? "").toLowerCase() === activeLower || (!p.startupName && d.names.length <= 1)),
  );
  if (pitched) out["lau-2"] = "Published on StartupTV";
  return out;
}

function computeStreak(days: Set<string>): number {
  if (days.size === 0) return 0;
  const cursor = new Date();
  if (!days.has(dayKey(cursor.getTime()))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (days.has(dayKey(cursor.getTime()))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

async function askAI(system: string, user: string): Promise<string> {
  const res = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ system, messages: [{ role: "user", content: user }] }),
  });
  if (!res.ok) throw new Error((await res.text()) || "AI request failed");
  return (await res.text()).trim();
}

const formatDay = (ts: number) =>
  new Date(ts).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

/* ---------------- Page ---------------- */

type AchievementCtx = {
  stagePct: Record<string, number>;
  validated: boolean;
  deckReady: boolean;
  mentorSession: boolean;
  invited: boolean;
  published: boolean;
  streak: number;
  xp: number;
};

type Achievement = { id: string; icon: string; title: string; desc: string; stage?: string; check: (c: AchievementCtx) => boolean };

const ACHIEVEMENTS: Achievement[] = [
  { id: "a-idea", icon: "🧠", title: "First Idea", desc: "Complete the Idea stage", stage: "idea", check: (c) => c.stagePct["idea"] === 100 },
  { id: "a-val", icon: "🔎", title: "Truth Seeker", desc: "Complete the Validation stage", stage: "validation", check: (c) => c.stagePct["validation"] === 100 },
  { id: "a-pro", icon: "🛠️", title: "Maker", desc: "Complete the Prototype stage", stage: "prototype", check: (c) => c.stagePct["prototype"] === 100 },
  { id: "a-beta", icon: "👥", title: "Beta Boss", desc: "Complete the Beta stage", stage: "beta", check: (c) => c.stagePct["beta"] === 100 },
  { id: "a-lau", icon: "🚀", title: "Launched", desc: "Complete the Launch stage", stage: "launch", check: (c) => c.stagePct["launch"] === 100 },
  { id: "a-sca", icon: "📈", title: "Operator", desc: "Complete the Scaling stage", stage: "scaling", check: (c) => c.stagePct["scaling"] === 100 },
  { id: "a-validated", icon: "✅", title: "Reality Check", desc: "Validate an idea with the AI", check: (c) => c.validated },
  { id: "a-deck", icon: "📑", title: "Deck Ready", desc: "Finish every required pitch slide", check: (c) => c.deckReady },
  { id: "a-published", icon: "📣", title: "Out There", desc: "Publish a startup to Discover", check: (c) => c.published },
  { id: "a-team", icon: "🤝", title: "Team Builder", desc: "Invite a co-founder", check: (c) => c.invited },
  { id: "a-mentor", icon: "🎓", title: "Mentored", desc: "Book a mentor session", check: (c) => c.mentorSession },
  { id: "a-streak", icon: "🔥", title: "On Fire", desc: "Make progress 7 days in a row", check: (c) => c.streak >= 7 },
  { id: "a-xp", icon: "⭐", title: "XP Collector", desc: "Earn 500 XP", check: (c) => c.xp >= 500 },
];

const REQUIRED_SLIDES = ["problem", "solution", "market", "demo", "model", "team", "financials", "ask"];

function ProgressPage() {
  const user = useStoredUser();
  const [data, setData] = useState<Data | null>(null);
  const [active, setActive] = useState(FALLBACK_NAME);
  const [prog, setProg] = useState<Prog>(EMPTY_PROG);
  const [stageKey, setStageKey] = useState(STAGES[0]!.key);
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");

  const [coach, setCoach] = useState("");
  const [coachLoading, setCoachLoading] = useState(false);
  const [coachError, setCoachError] = useState(false);
  const [help, setHelp] = useState<Record<string, string>>({});
  const [helpLoading, setHelpLoading] = useState<string | null>(null);

  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const celebrated = useRef(false);

  /* Load everything stored on this device. */
  useEffect(() => {
    const d = loadData();
    setData(d);
    const saved = localStorage.getItem("sl_active_startup");
    setActive(saved && d.names.includes(saved) ? saved : d.names[0]!);
  }, []);

  useEffect(() => {
    if (!data) return;
    celebrated.current = false;
    setProg(loadProgress(active));
    setLoadedFor(active);
    setCoach("");
    setCoachError(false);
    setHelp({});
    try {
      localStorage.setItem("sl_active_startup", active);
    } catch {
      /* ignore */
    }
  }, [active, data === null]); // eslint-disable-line react-hooks/exhaustive-deps

  const update = useCallback(
    (fn: (p: Prog) => Prog) => {
      setProg((p) => {
        const next = fn(p);
        write(PROGRESS_KEY(active), next);
        return next;
      });
    },
    [active],
  );

  /* Derived state. */
  const auto = useMemo(() => (data ? detect(active, data) : {}), [data, active]);
  const doneIds = useMemo(() => new Set([...Object.keys(prog.done), ...Object.keys(auto)]), [prog.done, auto]);
  const xp = ALL_MILESTONES.filter((m) => doneIds.has(m.id)).reduce((sum, m) => sum + m.xp, 0);
  const pct = Math.round((doneIds.size / ALL_MILESTONES.length) * 100);
  const level = [...LEVELS].reverse().find((l) => xp >= l.at) ?? LEVELS[0]!;
  const nextLevel = LEVELS.find((l) => l.at > xp) ?? null;

  const stagePctOf = (s: Stage) =>
    Math.round((s.milestones.filter((m) => doneIds.has(m.id)).length / s.milestones.length) * 100);

  const stagePct = useMemo(
    () => Object.fromEntries(STAGES.map((s) => [s.key, stagePctOf(s)])) as Record<string, number>,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [doneIds],
  );

  const activeDays = useMemo(() => {
    const days = new Set<string>(data?.progressDays ?? []);
    for (const d of Object.values(prog.done)) days.add(dayKey(d.at));
    for (const v of data?.validations ?? []) if (v.at) days.add(dayKey(v.at));
    for (const o of data?.outbox ?? []) if (o.at) days.add(dayKey(o.at));
    for (const s of data?.sessions ?? []) if (s.createdAt) days.add(dayKey(s.createdAt));
    for (const s of data?.userStartups ?? []) if (s.createdAt) days.add(dayKey(s.createdAt));
    for (const p of data?.pitches ?? []) if (p.mine && p.createdAt) days.add(dayKey(p.createdAt));
    return days;
  }, [data, prog.done]);
  const streak = computeStreak(activeDays);

  const achCtx: AchievementCtx = {
    stagePct,
    validated: (data?.validations.length ?? 0) > 0,
    deckReady: REQUIRED_SLIDES.every((id) => (data?.deck[id] ?? "").trim().length >= 50),
    mentorSession: (data?.sessions.length ?? 0) > 0,
    invited: (data?.outbox ?? []).some((o) => o.kind === "invite"),
    published: (data?.userStartups.length ?? 0) > 0,
    streak,
    xp,
  };
  const earned = ACHIEVEMENTS.filter((a) => a.check(achCtx));
  const earnedKey = earned.map((a) => a.id).join(",");

  /* Celebrate new achievements and level-ups (never when the page first loads). */
  useEffect(() => {
    if (!data || loadedFor !== active) return;
    const achKey = `sl_ach_seen_${active}`;
    const lvlKey = `sl_level_seen_${active}`;
    const seenRaw = localStorage.getItem(achKey);
    const seenLevel = Number(localStorage.getItem(lvlKey) ?? "0");

    if (celebrated.current && seenRaw !== null) {
      const seen = new Set(seenRaw.split(",").filter(Boolean));
      for (const a of earned) {
        if (!seen.has(a.id)) toast.success(`${a.icon} Achievement unlocked: ${a.title}`, { description: a.desc });
      }
      if (seenLevel && level.level > seenLevel) {
        toast.success(`Level up! You are now Level ${level.level}: ${level.title}`);
      }
    }
    try {
      localStorage.setItem(achKey, earnedKey);
      localStorage.setItem(lvlKey, String(level.level));
    } catch {
      /* ignore */
    }
    celebrated.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [earnedKey, level.level, data, active, loadedFor]);

  const stage = STAGES.find((s) => s.key === stageKey) ?? STAGES[0]!;
  const nextStep = ALL_MILESTONES.find((m) => !doneIds.has(m.id)) ?? null;
  const focusItems = prog.focus
    .map((id) => ALL_MILESTONES.find((m) => m.id === id))
    .filter((m): m is Milestone => !!m && !doneIds.has(m.id));

  /* Keep a small summary that the Dashboard reads, so both pages always show the same numbers. */
  const focusKey = focusItems.map((m) => m.title).join("|");
  useEffect(() => {
    if (!data || loadedFor !== active) return;
    write("sl_progress_summary", {
      active,
      pct,
      xp,
      level: level.level,
      levelTitle: level.title,
      streak,
      done: doneIds.size,
      total: ALL_MILESTONES.length,
      next: nextStep ? { title: nextStep.title, dest: ACTIONS[nextStep.id] ?? null } : null,
      focus: focusItems.map((m) => m.title),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, loadedFor, active, pct, xp, level.level, streak, doneIds.size, nextStep?.id, focusKey]);

  /* Actions. */
  const complete = (m: Milestone) => {
    update((p) => ({ ...p, done: { ...p.done, [m.id]: { at: Date.now() } } }));
    toast.success(`+${m.xp} XP — ${m.title}`);
  };

  const reopen = (m: Milestone) => {
    update((p) => {
      const done = { ...p.done };
      delete done[m.id];
      return { ...p, done };
    });
    toast("Milestone reopened");
  };

  const toggle = (m: Milestone) => {
    if (auto[m.id] || m.target) return;
    if (prog.done[m.id]) reopen(m);
    else complete(m);
  };

  const setCount = (m: Milestone, raw: number) => {
    const n = Math.max(0, Math.min(99999, Math.round(Number.isFinite(raw) ? raw : 0)));
    const target = m.target ?? 0;
    const wasDone = !!prog.done[m.id];
    update((p) => {
      const done = { ...p.done };
      if (n >= target && !done[m.id]) done[m.id] = { at: Date.now() };
      if (n < target && done[m.id]) delete done[m.id];
      return { ...p, counts: { ...p.counts, [m.id]: n }, done };
    });
    if (n >= target && !wasDone) toast.success(`+${m.xp} XP — ${m.title}`);
  };

  const setNote = (id: string, text: string) => update((p) => ({ ...p, notes: { ...p.notes, [id]: text } }));

  const toggleFocus = (id: string) => {
    if (prog.focus.includes(id)) {
      update((p) => ({ ...p, focus: p.focus.filter((x) => x !== id) }));
    } else if (prog.focus.filter((x) => !doneIds.has(x)).length >= 3) {
      toast.error("Focus on up to 3 milestones at a time");
    } else {
      update((p) => ({ ...p, focus: [...p.focus, id] }));
    }
  };

  const addStartup = () => {
    const name = newName.trim();
    if (name.length < 2) {
      toast.error("Give the startup a name");
      return;
    }
    if (!data) return;
    if (data.names.some((n) => n.toLowerCase() === name.toLowerCase())) {
      toast.error("That startup already exists");
      return;
    }
    const extra = read<string[]>("sl_progress_startups", []);
    write("sl_progress_startups", [...extra, name]);
    setData({ ...data, names: [...data.names, name] });
    setActive(name);
    setNewName("");
    setAdding(false);
  };

  const summary = () => {
    const lines = STAGES.map((s) => `${s.label}: ${stagePct[s.key]}%`).join("; ");
    const nexts = ALL_MILESTONES.filter((m) => !doneIds.has(m.id))
      .slice(0, 5)
      .map((m) => m.title)
      .join("; ");
    const desc = data?.profile.description.trim();
    const colon = desc ? desc.indexOf(":") : -1;
    const owner = desc && colon > 0 && colon < 60 ? desc.slice(0, colon).trim().toLowerCase() : null;
    const about = desc && (owner === null || owner === active.toLowerCase()) ? ` What it does: ${desc}` : "";
    return `Startup: ${active}.${about}\nProgress by stage: ${lines}.\nNext unfinished milestones: ${nexts || "none, everything is done"}.`;
  };

  const askCoach = async () => {
    setCoachLoading(true);
    setCoachError(false);
    try {
      const out = await askAI(
        "You are a practical, honest startup coach for a founder. Based on their progress, give exactly 3 numbered actions they should do THIS WEEK. " +
          "Each action is one or two sentences, concrete and doable in a few days, and tied to their next unfinished milestones. Plain text, no headings, under 150 words total.",
        summary(),
      );
      if (!out) throw new Error("Empty reply");
      setCoach(out);
    } catch {
      setCoachError(true);
      toast.error("The coach could not answer. Try again.");
    } finally {
      setCoachLoading(false);
    }
  };

  const askHelp = async (m: Milestone) => {
    setHelpLoading(m.id);
    try {
      const out = await askAI(
        "You are a startup coach. Explain how to complete this milestone for an early-stage startup with one concrete example. Plain text, no markdown, under 110 words, 3 short steps.",
        `${summary()}\nMilestone: ${m.title}. ${m.hint}`,
      );
      if (!out) throw new Error("Empty reply");
      setHelp((h) => ({ ...h, [m.id]: out }));
    } catch {
      toast.error("Could not load help. Try again.");
    } finally {
      setHelpLoading(null);
    }
  };

  const names = data?.names ?? [active];

  return (
    <div className="bg-mesh min-h-screen font-sans text-foreground">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <Link to="/dashboard" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-primary">
          <ArrowLeft className="h-4 w-4" /> Back
        </Link>

        <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border bg-card px-3 py-1 text-xs font-semibold text-primary">
              <Trophy className="h-3.5 w-3.5" /> Your Progress
            </span>
            <h1 className="font-display mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">
              {user ? `${user.name.split(" ")[0]}'s` : "Your"} <span className="text-gradient">Founder Journey</span>
            </h1>
            <p className="mt-3 max-w-2xl text-muted-foreground">
              Six stages, thirty milestones. Some complete themselves from what you do in Startify, the rest you tick off.
              Everything saves automatically.
            </p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <label className="flex items-center gap-2 text-sm">
              <span className="font-medium text-muted-foreground">Startup</span>
              <select
                value={active}
                onChange={(e) => setActive(e.target.value)}
                className="rounded-lg border bg-card px-3 py-2 text-sm font-semibold outline-none focus:ring-2 focus:ring-ring"
              >
                {names.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </label>
            {adding ? (
              <div className="flex gap-2">
                <input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && addStartup()}
                  placeholder="Startup name"
                  aria-label="New startup name"
                  maxLength={40}
                  className="h-9 rounded-lg border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
                />
                <button onClick={addStartup} className="rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground">
                  Add
                </button>
                <button onClick={() => setAdding(false)} className="rounded-lg border px-3 text-xs font-semibold hover:bg-accent">
                  Cancel
                </button>
              </div>
            ) : (
              <button
                onClick={() => setAdding(true)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
              >
                <Plus className="h-3.5 w-3.5" /> Track another startup
              </button>
            )}
          </div>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-4">
          <Stat icon={Target} label="Total XP" value={`${xp} / ${TOTAL_XP}`} />
          <Stat icon={Trophy} label="Level" value={`${level.level} · ${level.title}`} />
          <Stat
            icon={Flame}
            label={streak > 0 ? "Day streak" : "Make progress today to start a streak"}
            value={String(streak)}
          />
          <Stat icon={Award} label="Achievements" value={`${earned.length}/${ACHIEVEMENTS.length}`} />
        </div>
        {nextLevel && (
          <div className="mt-3">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${Math.min(100, ((xp - level.at) / (nextLevel.at - level.at)) * 100)}%` }}
              />
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {nextLevel.at - xp} XP to Level {nextLevel.level}: {nextLevel.title}
            </p>
          </div>
        )}

        {/* Next step + AI coach */}
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div className="rounded-lg border bg-card p-6 shadow-sm">
            <h2 className="font-display text-lg font-bold">Your next step</h2>
            {nextStep ? (
              <>
                <p className="mt-3 text-base font-semibold">{nextStep.title}</p>
                <p className="mt-1 text-sm text-muted-foreground">{nextStep.hint}</p>
                <p className="mt-1 text-xs font-semibold text-primary">+{nextStep.xp} XP</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {ACTIONS[nextStep.id] && (
                    <ActionLink
                      kind={ACTIONS[nextStep.id]!}
                      className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
                    />
                  )}
                  <button
                    onClick={() => {
                      const owner = STAGES.find((s) => s.milestones.some((m) => m.id === nextStep.id));
                      if (owner) setStageKey(owner.key);
                      setOpen(nextStep.id);
                    }}
                    className="rounded-lg border px-3 py-2 text-xs font-semibold hover:bg-accent"
                  >
                    Go to milestone
                  </button>
                  <button
                    onClick={() => toggleFocus(nextStep.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold hover:bg-accent"
                  >
                    <Star className={`h-3.5 w-3.5 ${prog.focus.includes(nextStep.id) ? "fill-primary text-primary" : ""}`} />
                    {prog.focus.includes(nextStep.id) ? "In this week's focus" : "Focus this week"}
                  </button>
                </div>
              </>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">
                Every milestone is complete. Outstanding work. Keep growing and add another startup to track.
              </p>
            )}
          </div>

          <div className="rounded-lg border bg-card p-6 shadow-sm">
            <h2 className="font-display flex items-center gap-2 text-lg font-bold">
              <Sparkles className="h-5 w-5 text-primary" /> AI coach
            </h2>
            {!coach && !coachLoading && !coachError && (
              <p className="mt-3 text-sm text-muted-foreground">
                Get three concrete actions for this week, based on where {active} is right now.
              </p>
            )}
            {coachLoading && (
              <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Looking at your progress…
              </p>
            )}
            {coach && !coachLoading && <p className="mt-3 whitespace-pre-line text-sm text-muted-foreground">{coach}</p>}
            <button
              onClick={askCoach}
              disabled={coachLoading}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-70"
            >
              {coach || coachError ? <RefreshCw className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
              {coachError ? "Try again" : coach ? "Ask again" : "What should I do next?"}
            </button>
            <p className="mt-3 text-xs text-muted-foreground">AI guidance to help you decide, not a guarantee.</p>
          </div>
        </div>

        {/* Overall */}
        <div className="mt-6 rounded-lg border bg-card p-6 shadow-sm">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-lg font-bold">Overall Progress</h2>
            <span className="font-display text-2xl font-bold text-primary">{pct}%</span>
          </div>
          <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            {doneIds.size} of {ALL_MILESTONES.length} milestones complete
          </p>

          <div className="mt-5 grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {STAGES.map((s) => {
              const Icon = s.icon;
              const p = stagePct[s.key] ?? 0;
              const activeStage = s.key === stageKey;
              return (
                <button
                  key={s.key}
                  onClick={() => setStageKey(s.key)}
                  aria-pressed={activeStage}
                  className={`rounded-xl border p-3 text-left transition-colors hover:bg-accent ${activeStage ? "border-primary bg-accent" : ""}`}
                >
                  <Icon className={`h-4 w-4 ${p === 100 ? "text-brand-green" : "text-primary"}`} />
                  <p className="mt-2 text-sm font-semibold">{s.label}</p>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${p}%` }} />
                  </div>
                  <p className="mt-1 text-[11px] text-muted-foreground">{p}%</p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          {/* Milestones */}
          <div className="rounded-lg border bg-card p-6 shadow-sm lg:col-span-2">
            <h2 className="font-display flex items-center gap-2 text-lg font-bold">
              <stage.icon className="h-5 w-5 text-primary" /> {stage.label} Stage Milestones
            </h2>
            <p className="text-sm text-muted-foreground">{stage.blurb}</p>
            <ul className="mt-4 space-y-2">
              {stage.milestones.map((m) => {
                const isDone = doneIds.has(m.id);
                const isAuto = !!auto[m.id];
                const count = prog.counts[m.id] ?? 0;
                const doneAt = prog.done[m.id]?.at;
                const expanded = open === m.id;
                const inFocus = prog.focus.includes(m.id);
                const actionKind = ACTIONS[m.id];
                return (
                  <li key={m.id} className={`rounded-xl border px-4 py-3 ${isDone ? "border-primary/40 bg-accent/50" : ""}`}>
                    <div className="flex items-start gap-3">
                      <button
                        onClick={() => toggle(m)}
                        disabled={isAuto || !!m.target}
                        aria-pressed={isDone}
                        aria-label={`${m.title}: ${isDone ? "complete" : "not complete"}`}
                        className="mt-0.5 shrink-0 disabled:cursor-default"
                      >
                        {isDone ? (
                          <CheckCircle2 className="h-5 w-5 text-primary" />
                        ) : (
                          <Circle className="h-5 w-5 text-muted-foreground/40 hover:text-primary" />
                        )}
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium">
                          <span className={isDone ? "line-through opacity-60" : ""}>{m.title}</span>
                          {isAuto && (
                            <span className="ml-2 rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                              {auto[m.id]}
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-muted-foreground">{m.hint}</p>
                        {doneAt && !isAuto && (
                          <p className="mt-0.5 text-[11px] text-muted-foreground">Done {formatDay(doneAt)}</p>
                        )}

                        {m.target && (
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <button
                              onClick={() => setCount(m, count - 1)}
                              aria-label={`Decrease ${m.unit}`}
                              className="h-7 w-7 rounded-lg border text-sm font-semibold hover:bg-accent"
                            >
                              −
                            </button>
                            <input
                              type="number"
                              min={0}
                              value={count}
                              onChange={(e) => setCount(m, Number(e.target.value))}
                              aria-label={`Number of ${m.unit}`}
                              className="h-7 w-16 rounded-lg border bg-background px-2 text-center text-sm outline-none focus:ring-2 focus:ring-ring"
                            />
                            <button
                              onClick={() => setCount(m, count + 1)}
                              aria-label={`Increase ${m.unit}`}
                              className="h-7 w-7 rounded-lg border text-sm font-semibold hover:bg-accent"
                            >
                              +
                            </button>
                            <span className="text-xs text-muted-foreground">
                              / {m.target} {m.unit}
                            </span>
                            <div className="h-1.5 w-24 overflow-hidden rounded-full bg-muted">
                              <div
                                className="h-full rounded-full bg-primary"
                                style={{ width: `${Math.min(100, (count / m.target) * 100)}%` }}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span className="text-xs font-semibold text-primary">+{m.xp} XP</span>
                        <div className="flex gap-1">
                          <button
                            onClick={() => toggleFocus(m.id)}
                            aria-label={inFocus ? "Remove from this week's focus" : "Focus on this milestone this week"}
                            aria-pressed={inFocus}
                            className="rounded-lg border p-1.5 hover:bg-accent"
                          >
                            <Star className={`h-3.5 w-3.5 ${inFocus ? "fill-primary text-primary" : ""}`} />
                          </button>
                          <button
                            onClick={() => setOpen(expanded ? null : m.id)}
                            aria-expanded={expanded}
                            aria-label="Notes and help"
                            className="rounded-lg border p-1.5 hover:bg-accent"
                          >
                            <Pencil className={`h-3.5 w-3.5 ${prog.notes[m.id] ? "text-primary" : ""}`} />
                          </button>
                        </div>
                      </div>
                    </div>

                    {expanded && (
                      <div className="mt-3 space-y-3 border-t pt-3">
                        <label className="block text-xs font-medium text-muted-foreground">
                          Notes or links (saved automatically)
                          <textarea
                            rows={3}
                            value={prog.notes[m.id] ?? ""}
                            onChange={(e) => setNote(m.id, e.target.value)}
                            placeholder="e.g. link to your landing page, or what you learned"
                            className="mt-1 w-full rounded-lg border bg-background p-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring"
                          />
                        </label>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            onClick={() => askHelp(m)}
                            disabled={helpLoading === m.id}
                            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold hover:bg-accent disabled:opacity-70"
                          >
                            {helpLoading === m.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Sparkles className="h-3.5 w-3.5" />
                            )}
                            {help[m.id] ? "Explain again" : "How do I do this?"}
                          </button>
                          {actionKind && (
                            <ActionLink
                              kind={actionKind}
                              className="rounded-lg border px-3 py-1.5 text-xs font-semibold hover:bg-accent"
                            />
                          )}
                        </div>
                        {help[m.id] && (
                          <p className="whitespace-pre-line rounded-lg bg-accent/40 p-3 text-sm text-muted-foreground">
                            {help[m.id]}
                          </p>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            <p className="mt-4 text-xs text-muted-foreground">
              Progress is saved on this device automatically. Milestones marked with a purple label complete themselves
              from your activity in other Startify features.
            </p>
          </div>

          <div className="space-y-6">
            <div className="rounded-lg border bg-card p-6 shadow-sm">
              <h2 className="font-display flex items-center gap-2 text-lg font-bold">
                <Star className="h-5 w-5 text-primary" /> This week's focus
              </h2>
              {focusItems.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">
                  Tap the star on up to 3 milestones to keep them here.
                </p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {focusItems.map((m) => (
                    <li key={m.id} className="flex items-center gap-2 text-sm">
                      <button
                        onClick={() => {
                          const ownerStage = STAGES.find((s) => s.milestones.some((x) => x.id === m.id));
                          if (ownerStage) setStageKey(ownerStage.key);
                          setOpen(m.id);
                        }}
                        className="flex-1 text-left font-medium hover:text-primary"
                      >
                        {m.title}
                      </button>
                      {!m.target && !auto[m.id] && (
                        <button
                          onClick={() => complete(m)}
                          className="rounded-lg border px-2 py-1 text-xs font-semibold hover:bg-accent"
                        >
                          Done
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-lg border bg-card p-6 shadow-sm">
              <h2 className="font-display text-lg font-bold">Levels</h2>
              <ul className="mt-4 space-y-3">
                {LEVELS.map((l) => {
                  const reached = xp >= l.at;
                  return (
                    <li key={l.level} className="flex items-start gap-3">
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${reached ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}
                      >
                        {l.level}
                      </span>
                      <div>
                        <p className="text-sm font-semibold">
                          {l.title} <span className="text-xs font-normal text-muted-foreground">· {l.at} XP</span>
                        </p>
                        <p className="text-xs text-muted-foreground">{l.desc}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="rounded-lg border bg-card p-6 shadow-sm">
              <h2 className="font-display text-lg font-bold">Achievements</h2>
              <div className="mt-4 grid grid-cols-2 gap-3">
                {ACHIEVEMENTS.map((a) => {
                  const isEarned = a.check(achCtx);
                  const content = (
                    <>
                      <span className="text-xl">{a.icon}</span>
                      <p className="mt-1 text-sm font-semibold">{a.title}</p>
                      <p className="text-xs text-muted-foreground">{a.desc}</p>
                      <p className="mt-1 text-[11px] font-semibold text-primary">
                        {isEarned ? "Unlocked" : a.stage ? `${stagePct[a.stage] ?? 0}%` : "Locked"}
                      </p>
                    </>
                  );
                  return a.stage ? (
                    <button
                      key={a.id}
                      onClick={() => setStageKey(a.stage!)}
                      className={`rounded-xl border p-3 text-left hover:bg-accent ${isEarned ? "" : "opacity-60"}`}
                    >
                      {content}
                    </button>
                  ) : (
                    <div key={a.id} className={`rounded-xl border p-3 ${isEarned ? "" : "opacity-60"}`}>
                      {content}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

function Stat({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string }) {
  return (
    <div className="rounded-lg border bg-card p-4 shadow-sm">
      <Icon className="h-5 w-5 text-primary" />
      <p className="font-display mt-2 text-xl font-bold">{value}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}