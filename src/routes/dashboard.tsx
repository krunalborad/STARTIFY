import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import {
  Brain,
  Rocket,
  CheckCircle2,
  Circle,
  Users,
  TrendingUp,
  ArrowRight,
  Calendar,
  Share2,
  Eye,
  Compass,
  MessageSquare,
  Timer,
  Play,
  Pause,
  RotateCcw,
  Lightbulb,
  Sparkles,
  Tv,
  GraduationCap,
  Trophy,
  Target,
  FileText,
  X,
  Star,
} from "lucide-react";
import { SiteHeader, SiteFooter, useStoredUser } from "@/components/site-chrome";
import { toast } from "sonner";

export const Route = createFileRoute("/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — STARTIFY" },
      { name: "description", content: "Startify takes you from startup idea to launch. See your real progress, your next steps and everything you can do." },
      { property: "og:title", content: "Dashboard — STARTIFY" },
      { property: "og:description", content: "Your startup journey in one place: validate, pitch, build a team, get mentored and launch." },
    ],
  }),
  component: DashboardPage,
});

/* ---------------- Destinations ---------------- */

type Dest = "ideas" | "pitch" | "validate" | "cofounders" | "mentors" | "discover" | "tv" | "progress";

function DestLink({ dest, className, children }: { dest: Dest; className: string; children: React.ReactNode }) {
  switch (dest) {
    case "ideas":
      return <Link to="/tools" search={{ tab: "idea" }} className={className}>{children}</Link>;
    case "pitch":
      return <Link to="/tools" search={{ tab: "pitch" }} className={className}>{children}</Link>;
    case "validate":
      return <Link to="/validate" className={className}>{children}</Link>;
    case "cofounders":
      return <Link to="/co-founders" className={className}>{children}</Link>;
    case "mentors":
      return <Link to="/mentors" className={className}>{children}</Link>;
    case "discover":
      return <Link to="/discover" className={className}>{children}</Link>;
    case "tv":
      return <Link to="/startup-tv" className={className}>{children}</Link>;
    case "progress":
      return <Link to="/progress" className={className}>{children}</Link>;
  }
}

const FEATURES: { dest: Dest; icon: React.ElementType; title: string; desc: string }[] = [
  { dest: "ideas", icon: Lightbulb, title: "Founder Tools", desc: "Generate startup ideas with AI and build a 10-slide pitch deck, slide by slide." },
  { dest: "validate", icon: Brain, title: "Validate", desc: "Get an honest, scored analysis of your idea: market, competitors, risks and tests to run this week." },
  { dest: "cofounders", icon: Users, title: "Co-Founders", desc: "Create a profile, get matched by skills and interests, and send invites." },
  { dest: "mentors", icon: GraduationCap, title: "Mentors", desc: "Ask the AI mentor anything, or book a session with a human mentor." },
  { dest: "discover", icon: Compass, title: "Discover", desc: "Publish your startup, find teams to join and follow other founders." },
  { dest: "tv", icon: Tv, title: "StartupTV", desc: "Share your pitch video and deck, and get investor-style scores and feedback." },
  { dest: "progress", icon: Trophy, title: "Progress", desc: "Track 30 milestones from idea to scaling, earn XP and keep a streak." },
];

/* ---------------- Data from this device ---------------- */

type Summary = {
  active: string;
  pct: number;
  xp: number;
  level: number;
  levelTitle: string;
  streak: number;
  done: number;
  total: number;
  next: { title: string; dest: Dest | null } | null;
  focus: string[];
};

type UserStartup = { name: string; stage?: string; category?: string; desc?: string };
type Validation = { title: string; total: number; at: number };
type SessionRec = { mentorName: string; startsAt: number; topic: string };
type PitchRec = { id: string; title: string; mine?: boolean; startupName?: string };

type Snap = {
  profileDesc: string;
  savedIdeas: number;
  validations: Validation[];
  slidesDone: number;
  requiredSlidesDone: number;
  hasCofounderProfile: boolean;
  invites: number;
  sessions: SessionRec[];
  chatMessages: number;
  startups: UserStartup[];
  activeName: string;
  myPitches: PitchRec[];
  summary: Summary | null;
  sprint: { count: number; minutes: number };
};

const REQUIRED_SLIDES = ["problem", "solution", "market", "demo", "model", "team", "financials", "ask"];
const ALL_SLIDES = [...REQUIRED_SLIDES, "competition", "traction"];

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

const dayKey = (ts: number) => new Date(ts).toLocaleDateString("en-CA");

function loadSnap(): Snap {
  const deck = read<Record<string, string>>("sl_pitch_deck", {});
  const written = (id: string) => (deck[id] ?? "").trim().length >= 50;
  const sprints = read<{ day: string; count: number; minutes: number }[]>("sl_sprints", []);
  const today = sprints.find((s) => s.day === dayKey(Date.now()));
  return {
    profileDesc: read<{ description?: string }>("sl_startup_profile", {}).description?.trim() ?? "",
    savedIdeas: read<unknown[]>("sl_saved_ideas", []).length,
    validations: read<Validation[]>("sl_validations", []),
    slidesDone: ALL_SLIDES.filter(written).length,
    requiredSlidesDone: REQUIRED_SLIDES.filter(written).length,
    hasCofounderProfile: read<unknown>("sl_cofounder_profile", null) !== null,
    invites: read<{ kind: string }[]>("sl_cf_outbox", []).filter((o) => o.kind === "invite").length,
    sessions: read<SessionRec[]>("sl_mentor_sessions", []),
    chatMessages: read<unknown[]>("sl_ai_mentor_chat", []).length,
    startups: read<UserStartup[]>("sl_user_startups", []),
    activeName: localStorage.getItem("sl_active_startup") ?? "",
    myPitches: read<PitchRec[]>("sl_pitches2", []).filter((p) => p.mine),
    summary: read<Summary | null>("sl_progress_summary", null),
    sprint: { count: today?.count ?? 0, minutes: today?.minutes ?? 0 },
  };
}

type Step = {
  id: string;
  icon: React.ElementType;
  title: string;
  desc: string;
  done: boolean;
  detail: string;
  links: { dest: Dest; label: string }[];
};

function buildSteps(s: Snap): Step[] {
  const latest = [...s.validations].sort((a, b) => b.at - a.at)[0];
  return [
    {
      id: "idea",
      icon: Lightbulb,
      title: "Define your idea",
      desc: "Turn a vague concept into a clear problem and solution.",
      done: s.profileDesc.length > 0 || s.savedIdeas > 0 || s.validations.length > 0,
      detail: s.savedIdeas > 0 ? `${s.savedIdeas} saved idea${s.savedIdeas === 1 ? "" : "s"}` : s.profileDesc ? "Idea described" : "No idea saved yet",
      links: [{ dest: "ideas", label: "Generate an idea" }],
    },
    {
      id: "validate",
      icon: Brain,
      title: "Validate it",
      desc: "Find out if the market is real before you build.",
      done: s.validations.length > 0,
      detail: latest ? `Latest: ${latest.title}, ${latest.total}/100` : "Not validated yet",
      links: [{ dest: "validate", label: "Validate an idea" }],
    },
    {
      id: "pitch",
      icon: FileText,
      title: "Build your pitch",
      desc: "Write the 10 slides investors expect to see.",
      done: s.requiredSlidesDone >= REQUIRED_SLIDES.length,
      detail: `${s.slidesDone}/${ALL_SLIDES.length} slides written`,
      links: [{ dest: "pitch", label: "Open Pitch Builder" }],
    },
    {
      id: "team",
      icon: Users,
      title: "Find your team",
      desc: "Match with co-founders whose skills fill your gaps.",
      done: s.hasCofounderProfile || s.invites > 0,
      detail: s.invites > 0 ? `${s.invites} invite${s.invites === 1 ? "" : "s"} sent` : s.hasCofounderProfile ? "Profile created" : "No profile yet",
      links: [{ dest: "cofounders", label: "Find a co-founder" }],
    },
    {
      id: "guidance",
      icon: GraduationCap,
      title: "Get guidance",
      desc: "Ask the AI mentor or book a human mentor.",
      done: s.sessions.length > 0 || s.chatMessages > 0,
      detail: s.sessions.length > 0 ? `${s.sessions.length} session${s.sessions.length === 1 ? "" : "s"} booked` : s.chatMessages > 0 ? "Chatted with the AI mentor" : "No mentoring yet",
      links: [{ dest: "mentors", label: "Ask a mentor" }],
    },
    {
      id: "launch",
      icon: Rocket,
      title: "Go public",
      desc: "Publish your startup and your pitch for feedback.",
      done: s.startups.length > 0 || s.myPitches.length > 0,
      detail:
        s.startups.length + s.myPitches.length > 0
          ? `${s.startups.length} startup${s.startups.length === 1 ? "" : "s"}, ${s.myPitches.length} pitch${s.myPitches.length === 1 ? "" : "es"} published`
          : "Nothing published yet",
      links: [
        { dest: "discover", label: "Publish a startup" },
        { dest: "tv", label: "Share a pitch" },
      ],
    },
  ];
}

/* ---------------- Focus sprint ---------------- */

const DURATIONS = [15, 25, 50];

function FocusSprint({ initial, onLogged }: { initial: { count: number; minutes: number }; onLogged: () => void }) {
  const [minutes, setMinutes] = useState(25);
  const [remaining, setRemaining] = useState(25 * 60);
  const [endAt, setEndAt] = useState<number | null>(null);
  const [today, setToday] = useState(initial);

  useEffect(() => setToday(initial), [initial]);

  const running = endAt !== null;

  const finish = useCallback(() => {
    setEndAt(null);
    setRemaining(minutes * 60);
    try {
      const list = read<{ day: string; count: number; minutes: number }[]>("sl_sprints", []);
      const key = dayKey(Date.now());
      const existing = list.find((s) => s.day === key);
      const next = existing
        ? list.map((s) => (s.day === key ? { ...s, count: s.count + 1, minutes: s.minutes + minutes } : s))
        : [...list, { day: key, count: 1, minutes }];
      localStorage.setItem("sl_sprints", JSON.stringify(next.slice(-30)));
    } catch {
      /* ignore */
    }
    setToday((t) => ({ count: t.count + 1, minutes: t.minutes + minutes }));
    toast.success(`Sprint complete. ${minutes} focus minutes logged.`);
    onLogged();
  }, [minutes, onLogged]);

  useEffect(() => {
    if (endAt === null) return;
    const id = setInterval(() => {
      const left = Math.ceil((endAt - Date.now()) / 1000);
      if (left <= 0) finish();
      else setRemaining(left);
    }, 250);
    return () => clearInterval(id);
  }, [endAt, finish]);

  const toggle = () => {
    if (running) {
      setRemaining(Math.max(1, Math.ceil((endAt! - Date.now()) / 1000)));
      setEndAt(null);
    } else {
      setEndAt(Date.now() + remaining * 1000);
    }
  };

  const reset = () => {
    setEndAt(null);
    setRemaining(minutes * 60);
  };

  const pick = (m: number) => {
    if (running) return;
    setMinutes(m);
    setRemaining(m * 60);
  };

  const mm = String(Math.floor(remaining / 60)).padStart(2, "0");
  const ss = String(remaining % 60).padStart(2, "0");
  const pct = 1 - remaining / (minutes * 60);

  return (
    <div className="rounded-lg border bg-card p-6 shadow-sm">
      <h3 className="font-display flex items-center gap-2 text-sm font-bold">
        <Timer className="h-4 w-4 text-primary" /> Focus sprint
      </h3>
      <p className="mt-1 text-xs text-muted-foreground">Pick a length and work on one milestone without distractions.</p>
      <div className="mt-3 flex gap-2" role="group" aria-label="Sprint length">
        {DURATIONS.map((d) => (
          <button
            key={d}
            onClick={() => pick(d)}
            disabled={running}
            aria-pressed={minutes === d}
            className={`rounded-full border px-3 py-1 text-xs font-semibold disabled:opacity-60 ${
              minutes === d ? "border-primary bg-primary text-primary-foreground" : "hover:bg-accent"
            }`}
          >
            {d} min
          </button>
        ))}
      </div>
      <div className="mt-4 font-display text-4xl font-extrabold tabular-nums text-primary" aria-live="off">
        {mm}:{ss}
      </div>
      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-secondary">
        <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct * 100}%` }} />
      </div>
      <div className="mt-4 flex gap-2">
        <button
          onClick={toggle}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-primary py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />} {running ? "Pause" : "Start"}
        </button>
        <button
          onClick={reset}
          aria-label="Reset sprint"
          className="flex h-9 w-9 items-center justify-center rounded-lg border hover:bg-accent"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        Today: <span className="font-bold text-foreground">{today.count}</span> sprint{today.count === 1 ? "" : "s"},{" "}
        <span className="font-bold text-foreground">{today.minutes}</span> focus minutes
      </p>
    </div>
  );
}

/* ---------------- Page ---------------- */

const formatWhen = (ts: number) =>
  new Date(ts).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

function DashboardPage() {
  const user = useStoredUser();
  const [snap, setSnap] = useState<Snap | null>(null);
  const [introHidden, setIntroHidden] = useState(true);

  const refresh = useCallback(() => setSnap(loadSnap()), []);

  useEffect(() => {
    refresh();
    try {
      setIntroHidden(localStorage.getItem("sl_intro_dismissed") === "1");
    } catch {
      setIntroHidden(false);
    }
  }, [refresh]);

  const dismissIntro = () => {
    setIntroHidden(true);
    try {
      localStorage.setItem("sl_intro_dismissed", "1");
    } catch {
      /* ignore */
    }
  };

  const steps = snap ? buildSteps(snap) : [];
  const doneCount = steps.filter((s) => s.done).length;
  const current = steps.find((s) => !s.done) ?? null;

  const activity =
    snap &&
    snap.profileDesc.length +
      snap.savedIdeas +
      snap.validations.length +
      snap.slidesDone +
      snap.invites +
      snap.sessions.length +
      snap.chatMessages +
      snap.startups.length +
      snap.myPitches.length;
  const isNew = snap !== null && !activity;

  const firstName = user?.name?.split(" ")[0];
  const upcoming = snap ? snap.sessions.filter((s) => s.startsAt > Date.now()).sort((a, b) => a.startsAt - b.startsAt) : [];

  const startup = snap ? (snap.startups.find((s) => s.name === snap.activeName) ?? snap.startups[0] ?? null) : null;
  const startupPitch = snap && startup ? snap.myPitches.find((p) => (p.startupName ?? "").toLowerCase() === startup.name.toLowerCase()) : null;
  const ideaTitle = snap?.profileDesc
    ? snap.profileDesc.indexOf(":") > 0 && snap.profileDesc.indexOf(":") < 60
      ? snap.profileDesc.slice(0, snap.profileDesc.indexOf(":")).trim()
      : "Your idea"
    : "";

  const shareStartup = async (name: string) => {
    const url = `${window.location.origin}/discover?q=${encodeURIComponent(name)}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied", { description: "It opens on this device for now." });
    } catch {
      toast("Share this startup", { description: url });
    }
  };

  const dash = 2 * Math.PI * 34;
  const summary = snap?.summary ?? null;

  return (
    <div className="bg-mesh min-h-screen font-sans text-foreground">
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
            {isNew ? "Welcome to Startify" : "Welcome back"}
            {firstName ? `, ${firstName}` : ""}! 👋
          </h1>
          <p className="mt-2 max-w-3xl text-muted-foreground">
            Startify is an AI-powered platform that takes anyone from startup idea to launch. Validate your idea, build a
            pitch, find a team and mentors, and share your startup with the community.
            {current && !isNew ? ` Next up: ${current.title.toLowerCase()}.` : ""}
          </p>
        </div>

        {/* First-time onboarding */}
        {isNew && !introHidden && (
          <section className="mt-8 rounded-lg border border-primary/40 bg-card p-6 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display flex items-center gap-2 text-xl font-bold">
                  <Sparkles className="h-5 w-5 text-primary" /> Start here: your first 3 steps
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  No startup yet? That is fine. Most founders start with one of these.
                </p>
              </div>
              <button
                onClick={dismissIntro}
                aria-label="Hide this introduction"
                className="rounded-lg border p-2 hover:bg-accent"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ol className="mt-5 grid gap-4 sm:grid-cols-3">
              {[
                { n: 1, t: "Get an idea", d: "Pick a category and let the AI suggest three startup ideas that fit your skills.", dest: "ideas" as Dest, l: "Generate ideas" },
                { n: 2, t: "Test it", d: "Describe your idea and get a scored analysis of the market, competitors and risks.", dest: "validate" as Dest, l: "Validate my idea" },
                { n: 3, t: "Build your pitch", d: "Write your 10 pitch slides with AI help, then share it for feedback.", dest: "pitch" as Dest, l: "Open Pitch Builder" },
              ].map((s) => (
                <li key={s.n} className="rounded-xl border p-4">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                    {s.n}
                  </span>
                  <p className="mt-3 font-semibold">{s.t}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{s.d}</p>
                  <DestLink
                    dest={s.dest}
                    className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
                  >
                    {s.l} <ArrowRight className="h-3.5 w-3.5" />
                  </DestLink>
                </li>
              ))}
            </ol>
          </section>
        )}

        {/* Your startup */}
        {snap && (
          <section className="mt-8 rounded-lg border bg-card p-6 shadow-sm">
            {startup ? (
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-brand-purple to-brand-pink font-display text-xl font-bold text-primary-foreground">
                  {startup.name[0]?.toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-lg font-bold">{startup.name}</h2>
                    {startup.stage && (
                      <span className="rounded-full bg-secondary px-3 py-0.5 text-xs font-semibold text-secondary-foreground">
                        {startup.stage} stage
                      </span>
                    )}
                    {startup.category && (
                      <span className="rounded-full border px-3 py-0.5 text-xs text-muted-foreground">{startup.category}</span>
                    )}
                  </div>
                  {startup.desc && <p className="mt-1 text-sm text-muted-foreground">{startup.desc}</p>}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link
                    to="/discover"
                    search={{ q: startup.name }}
                    className="inline-flex items-center gap-1.5 rounded-lg border px-4 py-2 text-sm font-semibold hover:bg-accent"
                  >
                    <Eye className="h-4 w-4" /> View on Discover
                  </Link>
                  {startupPitch && (
                    <Link
                      to="/startup-tv"
                      search={{ pitch: startupPitch.id }}
                      className="inline-flex items-center gap-1.5 rounded-lg border px-4 py-2 text-sm font-semibold hover:bg-accent"
                    >
                      <Tv className="h-4 w-4" /> Watch pitch
                    </Link>
                  )}
                  <button
                    onClick={() => void shareStartup(startup.name)}
                    className="inline-flex items-center gap-1.5 rounded-lg border px-4 py-2 text-sm font-semibold hover:bg-accent"
                  >
                    <Share2 className="h-4 w-4" /> Share
                  </button>
                </div>
              </div>
            ) : snap.profileDesc ? (
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                  <Lightbulb className="h-6 w-6" />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-lg font-bold">{ideaTitle}</h2>
                  <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{snap.profileDesc}</p>
                  <p className="mt-1 text-xs text-muted-foreground">This idea is not published yet.</p>
                </div>
                <DestLink
                  dest="discover"
                  className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
                >
                  Publish on Discover
                </DestLink>
              </div>
            ) : (
              <div className="text-center">
                <h2 className="font-display text-lg font-bold">You have not added a startup yet</h2>
                <p className="mx-auto mt-1 max-w-xl text-sm text-muted-foreground">
                  Your startup appears here once you describe it in the Pitch Builder or publish it on Discover.
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <DestLink dest="ideas" className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
                    Generate an idea
                  </DestLink>
                  <DestLink dest="discover" className="rounded-lg border px-4 py-2 text-sm font-semibold hover:bg-accent">
                    Create a startup
                  </DestLink>
                </div>
              </div>
            )}
          </section>
        )}

        {/* Real numbers */}
        {snap && (
          <div className="mt-6 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { v: String(snap.validations.length), l: "Ideas validated" },
              {
                v: snap.validations.length ? `${[...snap.validations].sort((a, b) => b.at - a.at)[0]!.total}/100` : "–",
                l: "Latest idea score",
              },
              { v: `${snap.slidesDone}/${ALL_SLIDES.length}`, l: "Pitch slides written" },
              { v: String(snap.startups.length), l: "Startups published" },
              { v: String(snap.myPitches.length), l: "StartupTV pitches" },
              { v: String(upcoming.length), l: "Upcoming mentor sessions" },
            ].map((m) => (
              <div key={m.l} className="rounded-lg border bg-card p-4 shadow-sm">
                <div className="font-display text-2xl font-bold text-primary">{m.v}</div>
                <div className="text-xs text-muted-foreground">{m.l}</div>
              </div>
            ))}
          </div>
        )}

        <div className="mt-8 grid gap-6 lg:grid-cols-3">
          {/* Journey */}
          <div className="rounded-lg border bg-card p-6 shadow-sm lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-lg font-bold">Your startup journey</h3>
              {snap && (
                <span className="text-xs text-muted-foreground">
                  {doneCount} of {steps.length} steps done. Updates automatically from what you do.
                </span>
              )}
            </div>
            {!snap && <p className="mt-5 text-sm text-muted-foreground">Loading your journey…</p>}
            <ul className="mt-5 space-y-3">
              {steps.map((s) => {
                const isCurrent = current?.id === s.id;
                const Icon = s.icon;
                return (
                  <li
                    key={s.id}
                    className={`flex items-start gap-4 rounded-xl border p-4 ${
                      isCurrent ? "border-primary bg-secondary/60" : s.done ? "bg-accent/50" : ""
                    }`}
                  >
                    <span
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                        s.done ? "bg-primary text-primary-foreground" : "bg-secondary text-primary"
                      }`}
                    >
                      {s.done ? <CheckCircle2 className="h-5 w-5" /> : <Icon className="h-5 w-5" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold">{s.title}</p>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            isCurrent ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"
                          }`}
                        >
                          {s.done ? "Done" : isCurrent ? "Next" : "Later"}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-muted-foreground">{s.desc}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{s.detail}</p>
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                        {s.links.map((l) => (
                          <DestLink
                            key={l.dest}
                            dest={l.dest}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                          >
                            {s.done ? "Open" : l.label} <ArrowRight className="h-3 w-3" />
                          </DestLink>
                        ))}
                      </div>
                    </div>
                    {!s.done && <Circle className="mt-1 h-4 w-4 shrink-0 text-muted-foreground" />}
                  </li>
                );
              })}
            </ul>

            {snap && (
              <>
                <h3 className="font-display mt-8 text-lg font-bold">Recommended next steps</h3>
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  {steps
                    .filter((s) => !s.done)
                    .slice(0, 3)
                    .map((s) => (
                      <DestLink
                        key={s.id}
                        dest={s.links[0]!.dest}
                        className="group rounded-xl border p-4 text-left transition-all hover:-translate-y-0.5 hover:border-primary hover:shadow-md"
                      >
                        <div className="font-semibold">{s.links[0]!.label}</div>
                        <p className="mt-1 text-xs text-muted-foreground">{s.desc}</p>
                        <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary">
                          Start <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                        </span>
                      </DestLink>
                    ))}
                  {steps.every((s) => s.done) && (
                    <p className="text-sm text-muted-foreground sm:col-span-3">
                      You have done every step. Keep going with your milestones in Progress.
                    </p>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            <div className="rounded-lg border bg-card p-6 shadow-sm">
              <h3 className="font-display text-sm font-bold">Your progress</h3>
              {summary ? (
                <>
                  <div className="mt-4 flex items-center gap-4">
                    <div className="relative flex h-20 w-20 items-center justify-center">
                      <svg viewBox="0 0 80 80" className="h-20 w-20 -rotate-90" aria-hidden="true">
                        <circle cx="40" cy="40" r="34" fill="none" stroke="var(--color-secondary)" strokeWidth="8" />
                        <circle
                          cx="40"
                          cy="40"
                          r="34"
                          fill="none"
                          stroke="var(--color-brand-purple)"
                          strokeWidth="8"
                          strokeLinecap="round"
                          strokeDasharray={`${dash * (summary.pct / 100)} ${dash}`}
                          className="transition-all duration-500"
                        />
                      </svg>
                      <span className="absolute font-display text-lg font-bold text-primary">{summary.pct}%</span>
                    </div>
                    <div className="text-sm">
                      <div className="font-semibold">{summary.active}</div>
                      <div className="mt-1 text-muted-foreground">
                        <span className="font-bold text-foreground">{summary.done}</span> of {summary.total} milestones
                      </div>
                      <div className="text-muted-foreground">
                        Level {summary.level}: {summary.levelTitle} · {summary.xp} XP
                      </div>
                      <div className="text-muted-foreground">Streak: {summary.streak} day{summary.streak === 1 ? "" : "s"}</div>
                    </div>
                  </div>
                  {summary.next && (
                    <p className="mt-4 rounded-lg bg-accent/40 p-3 text-xs text-muted-foreground">
                      <span className="font-semibold text-foreground">Next milestone:</span> {summary.next.title}
                    </p>
                  )}
                </>
              ) : (
                <p className="mt-3 text-sm text-muted-foreground">
                  Track 30 milestones from idea to scaling and earn XP as you go. Open Progress to start.
                </p>
              )}
              <DestLink dest="progress" className="mt-5 block rounded-lg border py-2 text-center text-sm font-semibold hover:bg-accent">
                {summary ? "View full progress" : "Start tracking progress"}
              </DestLink>
            </div>

            {summary && summary.focus.length > 0 && (
              <div className="rounded-lg border bg-card p-6 shadow-sm">
                <h3 className="font-display flex items-center gap-2 text-sm font-bold">
                  <Star className="h-4 w-4 text-primary" /> This week's focus
                </h3>
                <ul className="mt-3 space-y-2 text-sm">
                  {summary.focus.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Target className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> {f}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <FocusSprint initial={snap?.sprint ?? { count: 0, minutes: 0 }} onLogged={refresh} />

            <div className="rounded-lg border bg-card p-6 shadow-sm">
              <h3 className="font-display text-sm font-bold">Upcoming mentor sessions</h3>
              {upcoming.length === 0 ? (
                <div className="mt-3 text-sm text-muted-foreground">
                  <p>No sessions booked.</p>
                  <DestLink dest="mentors" className="mt-2 inline-flex items-center gap-1 font-semibold text-primary hover:underline">
                    Find a mentor <ArrowRight className="h-3.5 w-3.5" />
                  </DestLink>
                </div>
              ) : (
                <ul className="mt-4 space-y-3">
                  {upcoming.slice(0, 3).map((u) => (
                    <li key={`${u.mentorName}-${u.startsAt}`}>
                      <DestLink
                        dest="mentors"
                        className="flex items-center gap-3 rounded-xl border p-3 transition-all hover:-translate-y-0.5 hover:border-primary hover:shadow-md"
                      >
                        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-secondary text-primary">
                          <Calendar className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold">{u.mentorName}</div>
                          <div className="text-xs text-muted-foreground">{formatWhen(u.startsAt)}</div>
                        </div>
                      </DestLink>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>

        {/* What you can do on Startify */}
        <section className="mt-12">
          <h3 className="font-display text-xl font-bold">Everything you can do on Startify</h3>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Seven tools that work together, from your first idea to your public launch.
          </p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map(({ dest, icon: Icon, title, desc }) => (
              <DestLink
                key={dest}
                dest={dest}
                className="group rounded-xl border bg-card p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary hover:shadow-md"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-secondary text-primary">
                  <Icon className="h-5 w-5" />
                </span>
                <p className="mt-3 font-semibold">{title}</p>
                <p className="mt-1 text-sm text-muted-foreground">{desc}</p>
                <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary">
                  Open <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                </span>
              </DestLink>
            ))}
            <div className="flex flex-col justify-center rounded-xl border border-dashed p-5 text-sm text-muted-foreground">
              <TrendingUp className="h-5 w-5 text-primary" />
              <p className="mt-2">
                Everything you do here feeds your journey and your progress, so you always know what to do next.
              </p>
              {introHidden && isNew && (
                <button
                  onClick={() => setIntroHidden(false)}
                  className="mt-2 inline-flex items-center gap-1 text-left font-semibold text-primary hover:underline"
                >
                  <MessageSquare className="h-3.5 w-3.5" /> Show the quick start again
                </button>
              )}
            </div>
          </div>
        </section>

        <p className="mt-10 text-center text-xs text-muted-foreground">
          Your data is saved on this device for now. Numbers on this page come from what you have done in Startify.
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}