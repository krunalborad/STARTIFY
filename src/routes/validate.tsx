import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  Sparkles,
  Loader2,
  TrendingUp,
  AlertTriangle,
  Lightbulb,
  Copy,
  FileText,
  Rocket,
  RefreshCw,
  Trash2,
  FlaskConical,
  Swords,
} from "lucide-react";
import { toast } from "sonner";
import { SiteHeader, SiteFooter } from "@/components/site-chrome";

export const Route = createFileRoute("/validate")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { title?: string; desc?: string; category?: string; customer?: string } => {
    const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);
    return {
      title: str(search["title"]),
      desc: str(search["desc"]),
      category: str(search["category"]),
      customer: str(search["customer"]),
    };
  },
  head: () => ({
    meta: [
      { title: "Validate Your Idea — STARTIFY" },
      { name: "description", content: "Get an honest, structured analysis of your startup idea's market potential, competition, and next steps." },
      { property: "og:title", content: "Validate Your Idea — STARTIFY" },
      { property: "og:description", content: "AI analysis of market potential, competition, and next steps for your startup idea." },
    ],
  }),
  component: ValidatePage,
});

/* ---------------- Types & constants ---------------- */

const CATEGORIES = [
  "EdTech",
  "Sustainability",
  "FinTech",
  "HealthTech",
  "Food & Dining",
  "Fitness",
  "AI & Machine Learning",
  "Creator Economy",
  "Social Impact",
  "Other",
];
const STAGES = ["Idea", "Validation", "MVP"];

const SCORE_KEYS = ["problemClarity", "marketSize", "differentiation", "feasibility", "monetisation"] as const;
type ScoreKey = (typeof SCORE_KEYS)[number];

const SCORE_LABELS: Record<ScoreKey, { label: string; hint: string }> = {
  problemClarity: { label: "Problem clarity", hint: "Is the pain real and specific?" },
  marketSize: { label: "Market size", hint: "Are there enough reachable customers?" },
  differentiation: { label: "Differentiation", hint: "Why you, and not the alternatives?" },
  feasibility: { label: "Feasibility", hint: "Can a small team build it soon?" },
  monetisation: { label: "Monetisation", hint: "Will people pay, and how?" },
};

type Analysis = {
  scores: Record<ScoreKey, number>;
  verdict: string;
  market: string;
  competition: string;
  competitors: { name: string; difference: string }[];
  strengths: string[];
  risks: string[];
  next: string[];
  experiments: { title: string; howTo: string }[];
};

type Saved = {
  id: string;
  title: string;
  desc: string;
  category: string;
  stage: string;
  customer: string;
  model: string;
  analysis: Analysis;
  total: number;
  at: number;
};

type StartupProfile = { description: string; industry: string; audience: string };

const HISTORY_KEY = "sl_validations";
const PROFILE_KEY = "sl_startup_profile";
const DISCOVER_KEY = "sl_user_startups";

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

async function askAI(system: string, user: string): Promise<string> {
  const res = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ system, messages: [{ role: "user", content: user }] }),
  });
  if (!res.ok) throw new Error((await res.text()) || "AI request failed");
  return res.text();
}

const clampScore = (n: unknown) => {
  const v = typeof n === "number" ? n : Number(n);
  return Number.isFinite(v) ? Math.max(0, Math.min(20, Math.round(v))) : 0;
};

const strList = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim().length > 0) : [];

const str = (v: unknown) => (typeof v === "string" ? v : "");

/** Parses and cleans the AI reply so the UI never crashes on missing fields. */
function normalise(raw: unknown): Analysis {
  const o = (raw ?? {}) as Record<string, unknown>;
  const s = (o["scores"] ?? {}) as Record<string, unknown>;
  const scores = Object.fromEntries(SCORE_KEYS.map((k) => [k, clampScore(s[k])])) as Record<ScoreKey, number>;
  const competitors = Array.isArray(o["competitors"])
    ? (o["competitors"] as Record<string, unknown>[])
        .map((c) => ({ name: str(c?.["name"]), difference: str(c?.["difference"]) }))
        .filter((c) => c.name)
    : [];
  const experiments = Array.isArray(o["experiments"])
    ? (o["experiments"] as Record<string, unknown>[])
        .map((e) => ({ title: str(e?.["title"]), howTo: str(e?.["howTo"]) }))
        .filter((e) => e.title)
    : [];
  return {
    scores,
    verdict: str(o["verdict"]),
    market: str(o["market"]),
    competition: str(o["competition"]),
    competitors,
    strengths: strList(o["strengths"]),
    risks: strList(o["risks"]),
    next: strList(o["next"]),
    experiments,
  };
}

async function analyseIdea(input: {
  title: string;
  desc: string;
  category: string;
  stage: string;
  customer: string;
  model: string;
}): Promise<Analysis> {
  const system =
    "You are a sharp, honest startup analyst. Judge the idea critically, like an experienced early-stage investor. Do not flatter and do not inflate scores: " +
    "a typical decent first idea scores 8-13 per category, and 17+ is rare. If the description is vague, score clarity low and say what is missing. " +
    "Reply with ONLY a JSON object, no markdown fences, with these keys: " +
    "scores (object with integer keys problemClarity, marketSize, differentiation, feasibility, monetisation, each 0 to 20), " +
    "verdict (one honest sentence), market (2-3 sentences specific to this idea), competition (2 sentences), " +
    "competitors (array of 2-4 objects with name and difference; only name real companies or product types you are confident exist), " +
    "strengths (array of 3 short strings specific to this idea), risks (array of 3 short strings specific to this idea), " +
    "next (array of 3 concrete next steps), experiments (array of 3 objects with title and howTo: cheap tests that can be done this week).";

  const user = `Idea title: ${input.title}
Description: ${input.desc}
Category: ${input.category || "not specified"}
Stage: ${input.stage}
Target customer: ${input.customer || "not specified"}
How it makes money: ${input.model || "not specified"}`;

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const raw = await askAI(system, user);
      const start = raw.indexOf("{");
      const end = raw.lastIndexOf("}");
      if (start < 0 || end <= start) throw new Error("The AI reply was not valid JSON");
      const parsed = normalise(JSON.parse(raw.slice(start, end + 1)));
      if (!parsed.verdict && !parsed.market) throw new Error("The AI reply was empty");
      return parsed;
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Analysis failed");
}

const totalOf = (a: Analysis) => SCORE_KEYS.reduce((sum, k) => sum + a.scores[k], 0);

function verdictLabel(total: number) {
  if (total >= 85) return "Excellent";
  if (total >= 70) return "Strong";
  if (total >= 50) return "Promising";
  return "Needs work";
}

function reportText(v: Saved) {
  const a = v.analysis;
  return [
    `${v.title} — idea validation`,
    `Score: ${v.total}/100 (${verdictLabel(v.total)})`,
    a.verdict,
    "",
    ...SCORE_KEYS.map((k) => `${SCORE_LABELS[k].label}: ${a.scores[k]}/20`),
    "",
    `Market: ${a.market}`,
    `Competition: ${a.competition}`,
    ...(a.competitors.length ? ["Competitors:", ...a.competitors.map((c) => `- ${c.name}: ${c.difference}`)] : []),
    "",
    "Strengths:",
    ...a.strengths.map((s) => `- ${s}`),
    "Risks:",
    ...a.risks.map((s) => `- ${s}`),
    "Next steps:",
    ...a.next.map((s) => `- ${s}`),
    ...(a.experiments.length ? ["Experiments this week:", ...a.experiments.map((e) => `- ${e.title}: ${e.howTo}`)] : []),
  ].join("\n");
}

const inputClass =
  "w-full rounded-lg border bg-background px-4 text-sm outline-none focus:ring-2 focus:ring-ring";

/* ---------------- Page ---------------- */

function ValidatePage() {
  const search = Route.useSearch();
  const navigate = useNavigate();

  const [title, setTitle] = useState(search.title ?? "");
  const [desc, setDesc] = useState(search.desc ?? "");
  const [category, setCategory] = useState(search.category ?? "");
  const [stage, setStage] = useState("Idea");
  const [customer, setCustomer] = useState(search.customer ?? "");
  const [model, setModel] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [current, setCurrent] = useState<Saved | null>(null);
  const [delta, setDelta] = useState<number | null>(null);

  const [history, setHistory] = useStored<Saved[]>(HISTORY_KEY, []);
  const [profile] = useStored<StartupProfile>(PROFILE_KEY, { description: "", industry: "", audience: "" });

  const loadFromProfile = () => {
    const d = profile.description.trim();
    if (!d) {
      toast.error("No startup saved yet. Describe it in the Pitch Builder first.");
      return;
    }
    const colon = d.indexOf(":");
    if (colon > 0 && colon < 60) {
      setTitle(d.slice(0, colon).trim());
      setDesc(d.slice(colon + 1).trim());
    } else {
      setDesc(d);
    }
    if (profile.industry) setCategory(CATEGORIES.includes(profile.industry) ? profile.industry : "Other");
    if (profile.audience) setCustomer(profile.audience);
    toast.success("Loaded your startup");
  };

  const run = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 3 || desc.trim().length < 20) {
      toast.error("Add a title and a description of at least 20 characters");
      return;
    }
    setLoading(true);
    setError("");
    setCurrent(null);
    setDelta(null);
    try {
      const input = {
        title: title.trim(),
        desc: desc.trim(),
        category,
        stage,
        customer: customer.trim(),
        model: model.trim(),
      };
      const analysis = await analyseIdea(input);
      const total = totalOf(analysis);
      const entry: Saved = { id: `v-${Date.now()}`, ...input, analysis, total, at: Date.now() };
      const previous = history.find((h) => h.title.toLowerCase() === input.title.toLowerCase());
      setDelta(previous ? total - previous.total : null);
      setCurrent(entry);
      setHistory((list) => [entry, ...list].slice(0, 20));
      toast.success("Analysis ready");
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message.slice(0, 160) : "Could not analyse the idea");
    } finally {
      setLoading(false);
    }
  };

  const open = (v: Saved) => {
    setTitle(v.title);
    setDesc(v.desc);
    setCategory(v.category);
    setStage(v.stage);
    setCustomer(v.customer);
    setModel(v.model);
    setCurrent(v);
    setDelta(null);
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const remove = (id: string) => {
    setHistory((list) => list.filter((h) => h.id !== id));
    if (current?.id === id) setCurrent(null);
    toast.success("Validation deleted");
  };

  const copyReport = async () => {
    if (!current) return;
    try {
      await navigator.clipboard.writeText(reportText(current));
      toast.success("Report copied");
    } catch {
      toast.error("Could not copy the report");
    }
  };

  const buildDeck = () => {
    if (!current) return;
    try {
      localStorage.setItem(
        PROFILE_KEY,
        JSON.stringify({
          description: `${current.title}: ${current.desc}`,
          industry: current.category,
          audience: current.customer,
        } satisfies StartupProfile),
      );
    } catch {
      /* ignore */
    }
    toast.success("Idea sent to the Pitch Builder");
    navigate({ to: "/tools", search: { tab: "pitch" } });
  };

  const publish = () => {
    if (!current) return;
    try {
      const raw = localStorage.getItem(DISCOVER_KEY);
      const list = raw ? (JSON.parse(raw) as { name: string }[]) : [];
      if (list.some((s) => s.name.toLowerCase() === current.title.toLowerCase())) {
        toast("This startup is already on Discover");
        navigate({ to: "/discover" });
        return;
      }
      const startup = {
        id: `user-${Date.now()}`,
        initial: current.title[0]!.toUpperCase(),
        name: current.title,
        author: "You",
        stage: current.stage,
        category: current.category || "Other",
        desc: current.desc.slice(0, 280),
        team: 1,
        likes: 0,
        createdAt: Date.now(),
        needs: [] as string[],
        mine: true,
      };
      localStorage.setItem(DISCOVER_KEY, JSON.stringify([startup, ...list]));
      toast.success(`${current.title} is now live on Discover`);
      navigate({ to: "/discover" });
    } catch {
      toast.error("Could not publish to Discover");
    }
  };

  return (
    <div className="bg-mesh min-h-screen font-sans text-foreground">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <Link to="/dashboard" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-primary">
          <ArrowLeft className="h-4 w-4" /> Back
        </Link>
        <div className="mt-6 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border bg-card px-3 py-1 text-xs font-semibold text-primary">
            <Sparkles className="h-3.5 w-3.5" /> Idea Validation
          </span>
          <h1 className="font-display mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">
            Validate Your <span className="text-gradient">Startup Idea</span>
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-muted-foreground">
            Get an honest, scored analysis of your idea's market, competition and next steps
          </p>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          {/* ---------- Form ---------- */}
          <form onSubmit={run} className="rounded-lg border bg-card p-6 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-lg font-bold">Your Idea</h2>
              <button
                type="button"
                onClick={loadFromProfile}
                className="text-xs font-semibold text-primary hover:underline"
              >
                Use my saved startup
              </button>
            </div>
            <div className="mt-4 space-y-4">
              <div>
                <label htmlFor="idea-title" className="mb-1.5 block text-sm font-medium">Idea title *</label>
                <input
                  id="idea-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={60}
                  placeholder="e.g. FreshRoute"
                  className={`h-11 ${inputClass}`}
                />
              </div>
              <div>
                <label htmlFor="idea-desc" className="mb-1.5 block text-sm font-medium">What does it do, and for whom? *</label>
                <textarea
                  id="idea-desc"
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                  rows={5}
                  placeholder="Example: A mobile app that lets neighbourhood grocery stores offer same-day delivery using nearby part-time riders, so small shops can compete with the big apps."
                  className={`p-4 ${inputClass}`}
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  {desc.trim().length} characters. More detail gives a more useful analysis.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="idea-cat" className="mb-1.5 block text-sm font-medium">Category</label>
                  <select
                    id="idea-cat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className={`h-11 ${inputClass}`}
                  >
                    <option value="">Select category</option>
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="idea-stage" className="mb-1.5 block text-sm font-medium">Stage</label>
                  <select
                    id="idea-stage"
                    value={stage}
                    onChange={(e) => setStage(e.target.value)}
                    className={`h-11 ${inputClass}`}
                  >
                    {STAGES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="idea-customer" className="mb-1.5 block text-sm font-medium">Target customer</label>
                <input
                  id="idea-customer"
                  value={customer}
                  onChange={(e) => setCustomer(e.target.value)}
                  placeholder="e.g. small grocery store owners in Pune"
                  className={`h-11 ${inputClass}`}
                />
              </div>
              <div>
                <label htmlFor="idea-model" className="mb-1.5 block text-sm font-medium">How will it make money?</label>
                <input
                  id="idea-model"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder="e.g. 10% commission per gig"
                  className={`h-11 ${inputClass}`}
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary py-3 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/25 hover:bg-primary/90 disabled:opacity-70"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                {loading ? "Analyzing…" : current ? "Re-validate my idea" : "Validate My Idea"}
              </button>
            </div>
          </form>

          {/* ---------- Result ---------- */}
          <div className="rounded-lg border bg-card p-6 shadow-sm" aria-live="polite">
            <h2 className="font-display text-lg font-bold">AI Analysis</h2>

            {!current && !loading && !error && (
              <p className="mt-10 text-center text-sm text-muted-foreground">
                Describe your idea and click "Validate" to get a scored analysis. After you edit the idea, validate it again to see how the score changes.
              </p>
            )}

            {loading && (
              <div className="mt-10 flex flex-col items-center gap-3 text-sm text-muted-foreground">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
                Analyzing market, competition and risks…
              </div>
            )}

            {error && !loading && (
              <div className="mt-6 rounded-lg border border-destructive/40 p-4 text-sm">
                <p className="font-semibold text-destructive">The analysis did not finish</p>
                <p className="mt-1 text-muted-foreground">{error}</p>
                <button
                  onClick={(e) => run(e as unknown as React.FormEvent)}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold hover:bg-accent"
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Try again
                </button>
              </div>
            )}

            {current && !loading && <ResultView v={current} delta={delta} />}

            {current && !loading && (
              <div className="mt-6 grid gap-2 sm:grid-cols-3">
                <button
                  onClick={publish}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
                >
                  <Rocket className="h-3.5 w-3.5" /> Publish to Discover
                </button>
                <button
                  onClick={buildDeck}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold hover:bg-accent"
                >
                  <FileText className="h-3.5 w-3.5" /> Build pitch deck
                </button>
                <button
                  onClick={copyReport}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold hover:bg-accent"
                >
                  <Copy className="h-3.5 w-3.5" /> Copy report
                </button>
              </div>
            )}

            <p className="mt-6 text-xs text-muted-foreground">
              This is AI guidance to help you think, not a guarantee. Talk to real customers before you decide.
            </p>
          </div>
        </div>

        {/* ---------- History ---------- */}
        <section className="mt-10 rounded-lg border bg-card p-6 shadow-sm">
          <h2 className="font-display text-lg font-bold">My validations ({history.length})</h2>
          {history.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">
              Every analysis you run is saved here, so you can compare ideas or check progress after you improve one.
            </p>
          ) : (
            <ul className="mt-4 divide-y">
              {history.map((h) => (
                <li key={h.id} className="flex items-center gap-4 py-3">
                  <span className="font-display w-16 shrink-0 text-xl font-bold text-primary">{h.total}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{h.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {h.category || "No category"} • {verdictLabel(h.total)} •{" "}
                      {new Date(h.at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                    </p>
                  </div>
                  <button
                    onClick={() => open(h)}
                    className="rounded-lg border px-3 py-1.5 text-xs font-semibold hover:bg-accent"
                  >
                    Open
                  </button>
                  <button
                    onClick={() => remove(h.id)}
                    aria-label={`Delete ${h.title}`}
                    className="rounded-lg border p-2 text-muted-foreground hover:bg-accent hover:text-foreground"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

/* ---------------- Result view ---------------- */

function ResultView({ v, delta }: { v: Saved; delta: number | null }) {
  const a = v.analysis;
  return (
    <div className="mt-4 space-y-5 text-sm">
      <div className="rounded-xl border bg-background p-4">
        <div className="flex items-baseline justify-between gap-3">
          <span className="font-semibold">
            Idea Score <span className="ml-1 text-xs font-medium text-muted-foreground">{verdictLabel(v.total)}</span>
          </span>
          <span className="font-display text-2xl font-bold text-primary">
            {v.total}/100
            {delta !== null && delta !== 0 && (
              <span className={`ml-2 text-sm font-semibold ${delta > 0 ? "text-brand-green" : "text-destructive"}`}>
                {delta > 0 ? "+" : ""}
                {delta} since last time
              </span>
            )}
          </span>
        </div>
        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${v.total}%` }} />
        </div>
        {a.verdict && <p className="mt-3 text-muted-foreground">{a.verdict}</p>}

        <ul className="mt-4 space-y-3">
          {SCORE_KEYS.map((k) => (
            <li key={k}>
              <div className="flex items-baseline justify-between">
                <span className="font-medium">{SCORE_LABELS[k].label}</span>
                <span className="font-semibold">{a.scores[k]}/20</span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-primary/80" style={{ width: `${(a.scores[k] / 20) * 100}%` }} />
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">{SCORE_LABELS[k].hint}</p>
            </li>
          ))}
        </ul>
      </div>

      {a.market && <Section icon={TrendingUp} title="Market Potential">{a.market}</Section>}
      {a.competition && <Section icon={Lightbulb} title="Competition">{a.competition}</Section>}

      {a.competitors.length > 0 && (
        <div>
          <h3 className="flex items-center gap-2 font-semibold">
            <Swords className="h-4 w-4 text-primary" /> Who you will compete with
          </h3>
          <ul className="mt-1 space-y-1.5 text-muted-foreground">
            {a.competitors.map((c) => (
              <li key={c.name}>
                <span className="font-semibold text-foreground">{c.name}.</span> {c.difference}
              </li>
            ))}
          </ul>
        </div>
      )}

      <List title="Strengths" items={a.strengths} />
      <List title="Risks" items={a.risks} icon={AlertTriangle} />
      <List title="Recommended Next Steps" items={a.next} />

      {a.experiments.length > 0 && (
        <div>
          <h3 className="flex items-center gap-2 font-semibold">
            <FlaskConical className="h-4 w-4 text-primary" /> Tests to run this week
          </h3>
          <ul className="mt-1 space-y-1.5 text-muted-foreground">
            {a.experiments.map((e) => (
              <li key={e.title}>
                <span className="font-semibold text-foreground">{e.title}.</span> {e.howTo}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function Section({ icon: Icon, title, children }: { icon: React.ElementType; title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="flex items-center gap-2 font-semibold"><Icon className="h-4 w-4 text-primary" /> {title}</h3>
      <p className="mt-1 text-muted-foreground">{children}</p>
    </div>
  );
}

function List({ title, items, icon: Icon }: { title: string; items: string[]; icon?: React.ElementType }) {
  if (items.length === 0) return null;
  return (
    <div>
      <h3 className="flex items-center gap-2 font-semibold">{Icon ? <Icon className="h-4 w-4 text-primary" /> : null} {title}</h3>
      <ul className="mt-1 list-disc space-y-1 pl-5 text-muted-foreground">
        {items.map((i) => <li key={i}>{i}</li>)}
      </ul>
    </div>
  );
}