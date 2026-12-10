import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  Lightbulb,
  FileText,
  Users,
  Loader2,
  Zap,
  Download,
  Bookmark,
  Target,
  TrendingUp,
  MessageSquare,
  Sparkles,
  Trash2,
  Copy,
  RefreshCw,
  Printer,
  Check,
} from "lucide-react";
import { toast } from "sonner";
import { SiteHeader, SiteFooter } from "@/components/site-chrome";

type Tab = "idea" | "pitch";
const TAB_IDS: Tab[] = ["idea", "pitch"];

export const Route = createFileRoute("/tools")({
  validateSearch: (search: Record<string, unknown>): { tab?: Tab } => ({
    tab: TAB_IDS.includes(search.tab as Tab) ? (search.tab as Tab) : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Founder Tools — Idea Generator, Pitch Builder & Matching" },
      {
        name: "description",
        content:
          "Generate startup ideas, build a 10-slide pitch deck with AI, and find smart co-founder matches — all in one founder toolkit.",
      },
      { property: "og:title", content: "Founder Tools — STARTIFY" },
      {
        property: "og:description",
        content: "Idea generator, AI pitch deck builder and co-founder matching for anyone starting a startup.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ToolsPage,
});

/* ---------------- Shared helpers ---------------- */

/** localStorage-backed state. Loads after mount so server and client render the same HTML. */
function useStored<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) setValue(JSON.parse(raw) as T);
    } catch {
      /* ignore corrupted storage */
    }
    setReady(true);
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

  return [value, set, ready] as const;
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

/** Asks for JSON and retries once if the reply cannot be parsed. */
async function askJSON<T>(system: string, user: string, open: "{" | "[", close: "}" | "]"): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const raw = await askAI(system, user);
      const start = raw.indexOf(open);
      const end = raw.lastIndexOf(close);
      if (start < 0 || end <= start) throw new Error("The AI reply was not valid JSON");
      return JSON.parse(raw.slice(start, end + 1)) as T;
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("AI request failed");
}

const errMsg = (err: unknown, fallback: string) =>
  err instanceof Error && err.message ? err.message.slice(0, 120) : fallback;

async function copyText(text: string, okMessage: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(okMessage);
  } catch {
    toast.error("Could not copy. Select the text and copy it manually.");
  }
}

type StartupProfile = { description: string; industry: string; audience: string };
const EMPTY_PROFILE: StartupProfile = { description: "", industry: "", audience: "" };
const PROFILE_KEY = "sl_startup_profile";

/* ---------------- Page ---------------- */

function ToolsPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const tab: Tab = search.tab ?? "idea";

  const goTo = (t: Tab) => navigate({ to: "/tools", search: { tab: t } });

  const TABS: { id: Tab; label: string; icon: React.ElementType }[] = [
    { id: "idea", label: "Idea Generator", icon: Lightbulb },
    { id: "pitch", label: "Pitch Builder", icon: FileText },
  ];

  return (
    <div className="bg-mesh min-h-screen font-sans text-foreground">
      <SiteHeader />
      <div className="border-b bg-card/50">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-3 sm:px-6">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 pr-3 text-sm font-medium text-muted-foreground hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </Link>
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => goTo(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors ${
                tab === t.id ? "bg-primary text-primary-foreground" : "hover:bg-accent"
              }`}
            >
              <t.icon className="h-4 w-4" /> {t.label}
            </button>
          ))}
          <Link
            to="/co-founders"
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors hover:bg-accent"
          >
            <Users className="h-4 w-4" /> Smart Matching
          </Link>
        </div>
      </div>
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        {tab === "idea" && <IdeaGenerator onBuildDeck={() => goTo("pitch")} />}
        {tab === "pitch" && <PitchBuilder />}
      </main>
      <SiteFooter />
    </div>
  );
}

/* ---------------- Idea Generator ---------------- */

const CATEGORIES = [
  "EdTech",
  "Sustainability",
  "FinTech",
  "HealthTech",
  "AI & Machine Learning",
  "Creator Economy",
  "Food Tech",
  "Social Impact",
];

const AUDIENCES = ["Students", "Small businesses", "Families", "Creators", "Healthcare workers", "Anyone"];
const REGIONS = ["India", "Global", "USA", "Europe", "Southeast Asia", "Africa"];
const BUDGETS = ["Under $1k", "$1k - $10k", "$10k - $50k", "$50k+"];

type Idea = {
  name: string;
  pitch: string;
  category: string;
  marketSize: string;
  difficulty: string;
  timeToMarket: string;
  technologies: string[];
  targetCustomer: string;
  revenueModel: string;
  competitors: string[];
  risks: string[];
  firstWeekPlan: string[];
};

const SAVED_IDEAS_KEY = "sl_saved_ideas";

function IdeaGenerator({ onBuildDeck }: { onBuildDeck: () => void }) {
  const [category, setCategory] = useState(CATEGORIES[0]!);
  const [audience, setAudience] = useState(AUDIENCES[0]!);
  const [region, setRegion] = useState(REGIONS[0]!);
  const [budget, setBudget] = useState(BUDGETS[0]!);
  const [skills, setSkills] = useState("");
  const [loading, setLoading] = useState(false);
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [saved, setSaved] = useStored<Idea[]>(SAVED_IDEAS_KEY, []);
  const [, setProfile] = useStored<StartupProfile>(PROFILE_KEY, EMPTY_PROFILE);

  const generate = async () => {
    setLoading(true);
    setIdeas([]);
    try {
      const list = await askJSON<Idea[]>(
        "You invent realistic, buildable startup ideas for first-time founders of any age and background. Reply with ONLY a JSON array of exactly 3 distinct objects, no markdown fences. " +
          "Each object has keys: name (string), pitch (2 sentences), category (string), marketSize (e.g. \"$1.2B by 2028\"), " +
          "difficulty (Easy|Medium|Hard), timeToMarket (e.g. \"4-6 months\"), technologies (array of 3-4 short strings), " +
          "targetCustomer (one sentence), revenueModel (one sentence), competitors (array of 2-3 real or realistic names), " +
          "risks (array of 2-3 short strings), firstWeekPlan (array of 3 short action steps).",
        `Generate 3 fresh, specific startup ideas in the ${category} space.
Target audience: ${audience}. Region: ${region}. Starting budget: ${budget}.
Founder skills: ${skills.trim() || "not specified"}.
Make every idea different from the others and realistic to build with these constraints.`,
        "[",
        "]",
      );
      if (!Array.isArray(list) || list.length === 0) throw new Error("No ideas were returned");
      setIdeas(list.slice(0, 3));
    } catch (err) {
      toast.error(errMsg(err, "Could not generate ideas"));
    } finally {
      setLoading(false);
    }
  };

  const isSaved = (idea: Idea) => saved.some((s) => s.name === idea.name);

  const saveIdea = (idea: Idea) => {
    if (isSaved(idea)) {
      toast("Already saved");
      return;
    }
    setSaved((list) => [idea, ...list].slice(0, 30));
    toast.success("Idea saved");
  };

  const removeSaved = (name: string) => {
    setSaved((list) => list.filter((s) => s.name !== name));
    toast.success("Removed from saved ideas");
  };

  const buildDeck = (idea: Idea) => {
    setProfile({
      description: `${idea.name}: ${idea.pitch}`,
      industry: idea.category,
      audience: idea.targetCustomer,
    });
    toast.success("Idea sent to the Pitch Builder");
    onBuildDeck();
  };

  return (
    <div className="space-y-8">
      <section className="mx-auto max-w-3xl rounded-2xl border bg-card p-6 shadow-sm sm:p-8">
        <div className="text-center">
          <h1 className="font-display flex items-center justify-center gap-2 text-2xl font-extrabold sm:text-3xl">
            <Lightbulb className="h-6 w-6 text-primary" /> Startup Idea Generator
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Tell us what you can build and who you want to help. We will suggest three ideas that fit.
          </p>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-medium text-muted-foreground">
            Category
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1 h-11 w-full rounded-lg border bg-background px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-medium text-muted-foreground">
            Target audience
            <select
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
              className="mt-1 h-11 w-full rounded-lg border bg-background px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring"
            >
              {AUDIENCES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-medium text-muted-foreground">
            Region
            <select
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className="mt-1 h-11 w-full rounded-lg border bg-background px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring"
            >
              {REGIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-medium text-muted-foreground">
            Starting budget
            <select
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              className="mt-1 h-11 w-full rounded-lg border bg-background px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring"
            >
              {BUDGETS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="mt-3 block text-xs font-medium text-muted-foreground">
          Your skills (optional)
          <input
            value={skills}
            onChange={(e) => setSkills(e.target.value)}
            placeholder="e.g. React, design, sales, Python"
            className="mt-1 h-11 w-full rounded-lg border bg-background px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring"
          />
        </label>

        <button
          onClick={generate}
          disabled={loading}
          className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/25 hover:bg-primary/90 disabled:opacity-70"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
          {loading ? "Generating ideas…" : ideas.length ? "Generate 3 new ideas" : "Generate 3 ideas"}
        </button>
      </section>

      {loading && (
        <div className="mx-auto max-w-3xl space-y-3" aria-live="polite">
          {[0, 1, 2].map((i) => (
            <div key={i} className="animate-pulse rounded-2xl border bg-card p-6">
              <div className="h-5 w-1/3 rounded bg-muted" />
              <div className="mt-3 h-3 w-full rounded bg-muted" />
              <div className="mt-2 h-3 w-4/5 rounded bg-muted" />
            </div>
          ))}
        </div>
      )}

      {ideas.length > 0 && (
        <div className="mx-auto max-w-3xl space-y-5">
          {ideas.map((idea) => (
            <IdeaCard
              key={idea.name}
              idea={idea}
              saved={isSaved(idea)}
              onSave={() => saveIdea(idea)}
              onBuildDeck={() => buildDeck(idea)}
            />
          ))}
          <button
            onClick={generate}
            disabled={loading}
            className="mx-auto flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold hover:bg-accent disabled:opacity-60"
          >
            <RefreshCw className="h-4 w-4" /> Regenerate
          </button>
        </div>
      )}

      <section className="mx-auto max-w-3xl rounded-2xl border bg-card p-6 shadow-sm">
        <h2 className="font-display flex items-center gap-2 text-lg font-bold">
          <Bookmark className="h-5 w-5 text-primary" /> My saved ideas ({saved.length})
        </h2>
        {saved.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">
            Ideas you save show up here. Generate a few and tap Save on the ones you like.
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {saved.map((s) => (
              <li key={s.name} className="rounded-xl border p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">{s.name}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{s.pitch}</p>
                    <span className="mt-2 inline-block rounded-full bg-accent px-2 py-0.5 text-xs font-semibold">
                      {s.category}
                    </span>
                  </div>
                  <button
                    onClick={() => removeSaved(s.name)}
                    aria-label={`Delete ${s.name}`}
                    className="rounded-lg border p-2 text-muted-foreground hover:bg-accent hover:text-foreground"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <button
                  onClick={() => buildDeck(s)}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
                >
                  <FileText className="h-3.5 w-3.5" /> Build pitch deck
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function IdeaCard({
  idea,
  saved,
  onSave,
  onBuildDeck,
}: {
  idea: Idea;
  saved: boolean;
  onSave: () => void;
  onBuildDeck: () => void;
}) {
  const list = (items?: string[]) => (Array.isArray(items) ? items : []);
  return (
    <article className="rounded-2xl border bg-card p-6 shadow-sm">
      <div className="border-l-4 border-primary pl-4">
        <h2 className="font-display text-xl font-bold">{idea.name}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{idea.pitch}</p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 text-sm">
            <p className="flex flex-wrap items-center gap-2">
              <Target className="h-4 w-4 text-primary" /> Category:
              <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-semibold">{idea.category}</span>
            </p>
            <p className="flex flex-wrap items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary" /> Market size:
              <span className="font-semibold text-brand-green">{idea.marketSize}</span>
            </p>
            <p className="flex flex-wrap items-center gap-2">
              Difficulty:
              <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-semibold">{idea.difficulty}</span>
            </p>
            <p>
              Time to market: <span className="font-semibold text-primary">{idea.timeToMarket}</span>
            </p>
          </div>
          <div className="text-sm">
            <p className="font-semibold">Technologies</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {list(idea.technologies).map((t) => (
                <span key={t} className="rounded-full border px-2 py-0.5 text-xs">
                  {t}
                </span>
              ))}
            </div>
          </div>
        </div>

        <dl className="mt-5 space-y-3 text-sm">
          {idea.targetCustomer && (
            <div>
              <dt className="font-semibold">Target customer</dt>
              <dd className="text-muted-foreground">{idea.targetCustomer}</dd>
            </div>
          )}
          {idea.revenueModel && (
            <div>
              <dt className="font-semibold">How it makes money</dt>
              <dd className="text-muted-foreground">{idea.revenueModel}</dd>
            </div>
          )}
          {list(idea.competitors).length > 0 && (
            <div>
              <dt className="font-semibold">Competitors</dt>
              <dd className="mt-1 flex flex-wrap gap-1.5">
                {list(idea.competitors).map((c) => (
                  <span key={c} className="rounded-full border px-2 py-0.5 text-xs">
                    {c}
                  </span>
                ))}
              </dd>
            </div>
          )}
          {list(idea.risks).length > 0 && (
            <div>
              <dt className="font-semibold">Key risks</dt>
              <dd>
                <ul className="mt-1 list-disc space-y-0.5 pl-5 text-muted-foreground">
                  {list(idea.risks).map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              </dd>
            </div>
          )}
          {list(idea.firstWeekPlan).length > 0 && (
            <div>
              <dt className="font-semibold">Your first week</dt>
              <dd>
                <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-muted-foreground">
                  {list(idea.firstWeekPlan).map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ol>
              </dd>
            </div>
          )}
        </dl>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <button
            onClick={onSave}
            className="inline-flex items-center justify-center gap-2 rounded-lg border py-2.5 text-sm font-semibold hover:bg-accent"
          >
            <Bookmark className={`h-4 w-4 ${saved ? "fill-primary text-primary" : ""}`} />
            {saved ? "Saved" : "Save idea"}
          </button>
          <button
            onClick={onBuildDeck}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
          >
            <FileText className="h-4 w-4" /> Build pitch deck
          </button>
          <Link
            to="/validate"
            search={{
              title: idea.name,
              desc: idea.pitch,
              category: idea.category,
              customer: idea.targetCustomer,
            }}
            className="inline-flex items-center justify-center gap-2 rounded-lg border py-2.5 text-sm font-semibold hover:bg-accent"
          >
            <Check className="h-4 w-4" /> Validate
          </Link>
          <Link
            to="/discover"
            search={{ create: "1", newName: idea.name, newDesc: idea.pitch, newCategory: idea.category }}
            className="inline-flex items-center justify-center gap-2 rounded-lg border py-2.5 text-sm font-semibold hover:bg-accent"
          >
            Create startup
          </Link>
        </div>
      </div>
    </article>
  );
}

/* ---------------- Pitch Builder ---------------- */

type Slide = { id: string; title: string; prompt: string; example: string; required: boolean };

const SLIDES: Slide[] = [
  {
    id: "problem",
    title: "Problem Statement",
    prompt: "What key problem does your startup solve? Who has it, and how painful is it?",
    example: "Example: Small grocery stores lose customers to big delivery apps because they cannot afford their own delivery, and shoppers have no reliable local option.",
    required: true,
  },
  {
    id: "solution",
    title: "Solution",
    prompt: "How do you solve it, and why is your way better?",
    example: "Example: A simple app that lets neighbourhood stores offer same-day delivery using nearby part-time riders.",
    required: true,
  },
  {
    id: "market",
    title: "Market Opportunity",
    prompt: "How big is the market and who exactly is your first customer?",
    example: "Example: Millions of small grocery stores in India. We start with 200 stores in one city.",
    required: true,
  },
  {
    id: "demo",
    title: "Product Demo",
    prompt: "Walk through the core user flow in a few sentences.",
    example: "Example: The customer picks a nearby store, fills a basket and tracks the rider in three taps.",
    required: true,
  },
  {
    id: "model",
    title: "Business Model",
    prompt: "How do you make money? Pricing, margins, unit economics.",
    example: "Example: 8% commission per order plus a $10/month store subscription. About 55% gross margin.",
    required: true,
  },
  {
    id: "competition",
    title: "Competition",
    prompt: "Who else solves this and what is your unfair advantage?",
    example: "Example: Big delivery apps are broad. We win on lower fees and neighbourhood trust.",
    required: false,
  },
  {
    id: "traction",
    title: "Traction",
    prompt: "Users, revenue, waitlist, pilots — any proof it works.",
    example: "Example: 300 store signups in 4 weeks and a pilot of 40 stores with 90% on-time delivery.",
    required: false,
  },
  {
    id: "team",
    title: "Team",
    prompt: "Who is building this and why are you the right people?",
    example: "Example: A full-stack developer, an operations lead who ran a logistics team, and a mentor from retail.",
    required: true,
  },
  {
    id: "financials",
    title: "Financial Projections",
    prompt: "Where do you expect to be in 12-24 months?",
    example: "Example: 100k users and $400k annual revenue by month 18, break-even by month 22.",
    required: true,
  },
  {
    id: "ask",
    title: "Funding Ask",
    prompt: "How much do you need and what will it be spent on?",
    example: "Example: $150k for 18 months: 50% engineering, 30% store onboarding, 20% operations.",
    required: true,
  },
];

const DECK_KEY = "sl_pitch_deck";
const MIN_CHARS = 50;

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function PitchBuilder() {
  const [active, setActive] = useState(0);
  const [content, setContent] = useStored<Record<string, string>>(DECK_KEY, {});
  const [profile, setProfile] = useStored<StartupProfile>(PROFILE_KEY, EMPTY_PROFILE);
  const [busy, setBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Record<string, string>>({});

  const slide = SLIDES[active]!;
  const text = (id: string) => content[id] ?? "";
  const done = SLIDES.filter((s) => text(s.id).trim().length >= MIN_CHARS).length;
  const pct = Math.round((done / SLIDES.length) * 100);

  const context = () =>
    `Startup description: ${profile.description.trim()}\nIndustry: ${profile.industry.trim() || "not specified"}\nTarget customer: ${profile.audience.trim() || "not specified"}`;

  const needProfile = () => {
    if (profile.description.trim().length < 20) {
      toast.error("Describe your startup in a couple of sentences first");
      return true;
    }
    return false;
  };

  const setSlide = (id: string, value: string) => setContent((c) => ({ ...c, [id]: value }));

  const generateSlide = async (s: Slide) => {
    if (needProfile()) return;
    setBusy(`gen-${s.id}`);
    try {
      const others = SLIDES.filter((o) => o.id !== s.id && text(o.id).trim())
        .map((o) => `${o.title}: ${text(o.id).trim().slice(0, 300)}`)
        .join("\n");
      const out = await askAI(
        "You are a startup pitch coach. Write the content for ONE pitch deck slide. Be concrete, specific and investor-friendly. " +
          "60 to 110 words. Plain text only: no markdown, no headings, no preamble. Use short paragraphs or simple dashes for lists. " +
          "If you need a number you do not know, give a realistic estimate and mark it with (est.).",
        `${context()}\n\nSlide: ${s.title}\nWhat it must cover: ${s.prompt}\n${others ? `\nOther slides already written:\n${others}` : ""}`,
      );
      setSlide(s.id, out.trim());
      toast.success(`${s.title} drafted`);
    } catch (err) {
      toast.error(errMsg(err, "Could not generate this slide"));
    } finally {
      setBusy(null);
    }
  };

  const improveSlide = async (s: Slide) => {
    if (text(s.id).trim().length < 10) {
      toast.error("Write a few words first, then improve them");
      return;
    }
    setBusy(`imp-${s.id}`);
    try {
      const out = await askAI(
        "You are a startup pitch coach. Rewrite the user's slide text to be clearer, more specific and more convincing for investors. " +
          "Keep their facts and meaning. Do not invent traction or numbers they did not give. Plain text only, no markdown, no preamble, under 120 words.",
        `${profile.description.trim() ? context() + "\n\n" : ""}Slide: ${s.title}\nText to improve:\n${text(s.id)}`,
      );
      setSlide(s.id, out.trim());
      toast.success("Slide improved");
    } catch (err) {
      toast.error(errMsg(err, "Could not improve this slide"));
    } finally {
      setBusy(null);
    }
  };

  const reviewSlide = async (s: Slide) => {
    if (text(s.id).trim().length < 10) {
      toast.error("Write something first to get feedback");
      return;
    }
    setBusy(`fb-${s.id}`);
    try {
      const out = await askAI(
        "You are a tough but kind investor reviewing one pitch slide. Give exactly 3 short bullet points starting with '- ': what works, what is missing, and one concrete fix. No preamble.",
        `${profile.description.trim() ? context() + "\n\n" : ""}Slide: ${s.title}\n${text(s.id)}`,
      );
      setFeedback((f) => ({ ...f, [s.id]: out.trim() }));
    } catch (err) {
      toast.error(errMsg(err, "Could not get feedback"));
    } finally {
      setBusy(null);
    }
  };

  const generateFullDeck = async () => {
    if (needProfile()) return;
    const empty = SLIDES.filter((s) => text(s.id).trim().length < MIN_CHARS);
    if (empty.length === 0) {
      toast("Every slide already has content. Use Regenerate on a single slide.");
      return;
    }
    setBusy("full");
    try {
      const keys = empty.map((s) => `${s.id} (${s.title}: ${s.prompt})`).join("\n");
      const result = await askJSON<Record<string, string>>(
        "You are a startup pitch coach. Write content for the requested pitch deck slides. Reply with ONLY a JSON object, no markdown fences. " +
          "Each key is a slide id and each value is plain text of 50 to 100 words, concrete and investor-friendly, with no markdown. " +
          "If you need a number you do not know, give a realistic estimate and mark it with (est.).",
        `${context()}\n\nWrite these slides:\n${keys}`,
        "{",
        "}",
      );
      setContent((c) => {
        const next = { ...c };
        for (const s of empty) {
          const v = result[s.id];
          if (typeof v === "string" && v.trim()) next[s.id] = v.trim();
        }
        return next;
      });
      toast.success(`Drafted ${empty.length} slide${empty.length === 1 ? "" : "s"}. Review and edit each one.`);
    } catch (err) {
      toast.error(errMsg(err, "Could not generate the deck"));
    } finally {
      setBusy(null);
    }
  };

  const deckText = () =>
    SLIDES.map((s, i) => `${i + 1}. ${s.title}\n\n${text(s.id).trim() || "(empty)"}\n`).join("\n---\n\n");

  const exportDeck = () => {
    const header = profile.description.trim() ? `Pitch deck\n${profile.description.trim()}\n\n===\n\n` : "";
    const url = URL.createObjectURL(new Blob([header + deckText()], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "pitch-deck.txt";
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Pitch deck exported");
  };

  const printDeck = () => {
    const w = window.open("", "_blank");
    if (!w) {
      toast.error("Allow pop-ups for this site to print or save as PDF");
      return;
    }
    const slidesHtml = SLIDES.map(
      (s, i) => `<section><h2>${i + 1}. ${escapeHtml(s.title)}</h2><p>${escapeHtml(text(s.id).trim() || "(empty)").replace(/\n/g, "<br>")}</p></section>`,
    ).join("");
    w.document.write(
      `<!doctype html><html><head><meta charset="utf-8"><title>Pitch deck</title><style>
      body{font-family:Georgia,serif;margin:0;color:#111}
      section{page-break-after:always;padding:64px 72px;min-height:90vh}
      h1{font-size:14px;font-weight:normal;color:#666;padding:32px 72px 0}
      h2{font-size:34px;margin:0 0 24px}
      p{font-size:18px;line-height:1.6;max-width:720px}
      </style></head><body><h1>${escapeHtml(profile.description.trim().slice(0, 140))}</h1>${slidesHtml}</body></html>`,
    );
    w.document.close();
    w.focus();
    w.print();
  };

  const clearDeck = () => {
    setContent({});
    setFeedback({});
    toast.success("Deck cleared");
  };

  const generating = busy === `gen-${slide.id}`;
  const improving = busy === `imp-${slide.id}`;
  const reviewing = busy === `fb-${slide.id}`;
  const anyBusy = busy !== null;
  const hasText = text(slide.id).trim().length > 0;

  return (
    <section>
      <div className="rounded-2xl border bg-card p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display flex items-center gap-2 text-xl font-bold">
              <FileText className="h-5 w-5 text-primary" /> Pitch Deck Builder
            </h1>
            <p className="text-xs text-muted-foreground">
              Progress: {done}/{SLIDES.length} slides completed
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => copyText(deckText(), "Deck copied to clipboard")}
              className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold hover:bg-accent"
            >
              <Copy className="h-4 w-4" /> Copy
            </button>
            <button
              onClick={printDeck}
              className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold hover:bg-accent"
            >
              <Printer className="h-4 w-4" /> PDF
            </button>
            <button
              onClick={exportDeck}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
            >
              <Download className="h-4 w-4" /> Export
            </button>
          </div>
        </div>
        <div className="mt-3 flex items-center gap-3">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
          </div>
          <span className="text-xs font-semibold text-muted-foreground">{pct}%</span>
        </div>
      </div>

      <div className="mt-5 rounded-2xl border bg-card p-5 shadow-sm">
        <h2 className="font-display flex items-center gap-2 text-base font-bold">
          <Sparkles className="h-4 w-4 text-primary" /> Your startup in a few lines
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Fill this once. The AI uses it to write every slide for you.
        </p>
        <textarea
          aria-label="Startup description"
          rows={3}
          value={profile.description}
          onChange={(e) => setProfile((p) => ({ ...p, description: e.target.value }))}
          placeholder="What does your startup do, for whom, and why does it matter?"
          className="mt-3 w-full rounded-lg border bg-background p-3 text-sm outline-none focus:ring-2 focus:ring-ring"
        />
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <input
            aria-label="Industry"
            value={profile.industry}
            onChange={(e) => setProfile((p) => ({ ...p, industry: e.target.value }))}
            placeholder="Industry (e.g. EdTech)"
            className="h-10 rounded-lg border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
          <input
            aria-label="Target customer"
            value={profile.audience}
            onChange={(e) => setProfile((p) => ({ ...p, audience: e.target.value }))}
            placeholder="Target customer (e.g. small shop owners)"
            className="h-10 rounded-lg border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            onClick={generateFullDeck}
            disabled={anyBusy}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/25 hover:bg-primary/90 disabled:opacity-70"
          >
            {busy === "full" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {busy === "full" ? "Writing your deck…" : "Generate full deck with AI"}
          </button>
          <button
            onClick={clearDeck}
            disabled={anyBusy}
            className="inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold hover:bg-accent disabled:opacity-60"
          >
            <Trash2 className="h-4 w-4" /> Clear deck
          </button>
        </div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[16rem_1fr]">
        <aside className="rounded-2xl border bg-card p-3 shadow-sm">
          <p className="px-2 py-1 text-sm font-semibold">Slides</p>
          <ul className="mt-1 space-y-1">
            {SLIDES.map((s, i) => {
              const complete = text(s.id).trim().length >= MIN_CHARS;
              return (
                <li key={s.id}>
                  <button
                    onClick={() => setActive(i)}
                    className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                      i === active ? "bg-primary text-primary-foreground" : "hover:bg-accent"
                    }`}
                  >
                    <span
                      className={`h-2.5 w-2.5 shrink-0 rounded-full border ${complete ? "bg-brand-green" : "bg-transparent"}`}
                    />
                    <span className="flex-1">
                      {s.title}
                      {s.required && (
                        <span className="ml-1.5 rounded bg-accent px-1.5 py-0.5 text-[10px] font-semibold text-accent-foreground">
                          Required
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        <div className="rounded-2xl border bg-card p-5 shadow-sm">
          <h2 className="font-display text-lg font-bold">{slide.title}</h2>
          <p className="mt-1 text-xs text-muted-foreground">{slide.prompt}</p>
          <p className="mt-1 text-xs italic text-muted-foreground">{slide.example}</p>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              onClick={() => generateSlide(slide)}
              disabled={anyBusy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-70"
            >
              {generating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              {hasText ? "Regenerate with AI" : "Write with AI"}
            </button>
            <button
              onClick={() => improveSlide(slide)}
              disabled={anyBusy || !hasText}
              className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold hover:bg-accent disabled:opacity-50"
            >
              {improving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
              Improve my text
            </button>
            <button
              onClick={() => reviewSlide(slide)}
              disabled={anyBusy || !hasText}
              className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold hover:bg-accent disabled:opacity-50"
            >
              {reviewing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <MessageSquare className="h-3.5 w-3.5" />}
              Get feedback
            </button>
          </div>

          <label htmlFor="slide-content" className="mt-4 block text-sm font-medium">
            Content
          </label>
          <textarea
            id="slide-content"
            rows={10}
            value={text(slide.id)}
            onChange={(e) => setSlide(slide.id, e.target.value)}
            placeholder="Write your slide content here, or tap Write with AI…"
            className="mt-1.5 w-full rounded-lg border bg-background p-4 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
          <p className="mt-1 text-xs text-muted-foreground">
            {text(slide.id).length} characters (add at least {MIN_CHARS} characters to mark as complete)
          </p>

          {feedback[slide.id] && (
            <div className="mt-3 rounded-lg border border-primary/30 bg-accent/40 p-3 text-sm">
              <p className="font-semibold">Investor feedback</p>
              <p className="mt-1 whitespace-pre-line text-muted-foreground">{feedback[slide.id]}</p>
            </div>
          )}

          <div className="mt-4 flex gap-2">
            <button
              onClick={() => setActive((i) => Math.max(0, i - 1))}
              disabled={active === 0}
              className="rounded-lg border px-4 py-2 text-sm font-semibold hover:bg-accent disabled:opacity-50"
            >
              Previous
            </button>
            <button
              onClick={() => setActive((i) => Math.min(SLIDES.length - 1, i + 1))}
              disabled={active === SLIDES.length - 1}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}