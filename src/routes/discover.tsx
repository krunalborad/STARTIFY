import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Search,
  Users,
  Heart,
  Plus,
  Bookmark,
  Shuffle,
  Flame,
  X,
  Trash2,
  Check,
  Send,
} from "lucide-react";
import { toast } from "sonner";
import { SiteHeader, SiteFooter } from "@/components/site-chrome";

export const Route = createFileRoute("/discover")({
  validateSearch: (
    search: Record<string, unknown>,
  ): {
    q?: string;
    category?: string;
    stage?: string;
    sort?: string;
    role?: string;
    create?: string;
    newName?: string;
    newDesc?: string;
    newCategory?: string;
  } => {
    const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);
    return {
      q: str(search["q"]),
      category: str(search["category"]),
      stage: str(search["stage"]),
      sort: str(search["sort"]),
      role: str(search["role"]),
      create: search["create"] === "1" || search["create"] === 1 ? "1" : undefined,
      newName: str(search["newName"]),
      newDesc: str(search["newDesc"]),
      newCategory: str(search["newCategory"]),
    };
  },
  head: () => ({
    meta: [
      { title: "Discover Startups — STARTIFY" },
      { name: "description", content: "Explore ideas and join teams. Find exciting early-stage startups to join, follow, or get inspired by." },
      { property: "og:title", content: "Discover Startups — STARTIFY" },
      { property: "og:description", content: "Explore ideas and join teams. Find exciting early-stage startups to join, follow, or get inspired by." },
    ],
  }),
  component: DiscoverPage,
});

/* ---------------- Data ---------------- */

type Startup = {
  id: string;
  initial: string;
  name: string;
  author: string;
  stage: string;
  category: string;
  desc: string;
  team: number;
  likes: number;
  createdAt: number;
  needs: string[];
  mine?: boolean;
};

type JoinRequest = { startupId: string; role: string; message: string; at: number };

const DAY = 24 * 60 * 60 * 1000;
const BASE = new Date("2026-12-06T00:00:00Z").getTime();

const SEED: Startup[] = [
  { id: "ecotrack", initial: "E", name: "EcoTrack", author: "Sarah Chen", stage: "MVP", category: "Sustainability", desc: "Help people track and reduce their carbon footprint through gamified daily challenges and community competitions.", team: 3, likes: 47, createdAt: BASE - 2 * DAY, needs: ["React dev", "Designer"] },
  { id: "studybuddy-ai", initial: "S", name: "StudyBuddy AI", author: "Marcus Johnson", stage: "Idea", category: "EdTech", desc: "A personalized study companion that creates personalized learning paths and connects learners for collaborative study sessions.", team: 2, likes: 32, createdAt: BASE - 5 * DAY, needs: ["ML engineer", "Growth"] },
  { id: "localeats", initial: "L", name: "LocalEats", author: "Emma Rodriguez", stage: "Validation", category: "Food & Dining", desc: "Connect diners with local restaurants offering exclusive discounts and healthy meal options.", team: 4, likes: 28, createdAt: BASE - 7 * DAY, needs: ["Ops lead", "Sales"] },
  { id: "fitcampus", initial: "F", name: "FitCircle", author: "Jordan Lee", stage: "Idea", category: "Fitness", desc: "Neighbourhood fitness challenges with workout buddy matching and local league organisation tools.", team: 1, likes: 19, createdAt: BASE - 8 * DAY, needs: ["Co-founder", "Mobile dev"] },
  { id: "noteswap", initial: "N", name: "NoteSwap", author: "Amy Foster", stage: "MVP", category: "EdTech", desc: "Peer-to-peer note sharing marketplace with smart summaries and study guides for every subject.", team: 5, likes: 41, createdAt: BASE - 14 * DAY, needs: ["Backend dev"] },
  { id: "budgetu", initial: "B", name: "BudgetU", author: "Ryan Kim", stage: "Validation", category: "FinTech", desc: "Simple budgeting app that tracks everyday spending, subscriptions, and finds local deals automatically.", team: 2, likes: 15, createdAt: BASE - 21 * DAY, needs: ["Fintech advisor", "Designer"] },
];

const CATEGORY_OPTIONS = [
  "Sustainability",
  "EdTech",
  "Food & Dining",
  "Fitness",
  "FinTech",
  "HealthTech",
  "AI & Machine Learning",
  "Creator Economy",
  "Social Impact",
  "Other",
];
const STAGES = ["All", "Idea", "Validation", "MVP"];
const SORTS = ["Newest", "Most Liked", "Biggest Team"];
const ROLE_OPTIONS = [
  "React dev",
  "Mobile dev",
  "Backend dev",
  "Designer",
  "ML engineer",
  "Growth",
  "Sales",
  "Ops lead",
  "Co-founder",
  "Advisor",
];

/** "Looking for" filter: matches the free-text roles with simple keywords. */
const ROLE_FILTERS: Record<string, RegExp> = {
  Developer: /dev|engineer/i,
  Designer: /design/i,
  "Growth & sales": /growth|sales|market/i,
  "Co-founder": /co-?founder/i,
  "Ops & advisors": /ops|advis/i,
};
const ROLE_FILTER_NAMES = ["Any role", ...Object.keys(ROLE_FILTERS)];

const PAGE_SIZE = 6;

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

/** Finds the id of a pitch you published on StartupTV for this startup. */
function findPitchId(startupName: string): string | undefined {
  try {
    const raw = localStorage.getItem("sl_pitches2");
    const list = raw ? (JSON.parse(raw) as { id: string; mine?: boolean; startupName?: string }[]) : [];
    return list.find((p) => p.mine && (p.startupName ?? "").toLowerCase() === startupName.toLowerCase())?.id;
  } catch {
    return undefined;
  }
}

/** Maps an open role like "ML engineer" to a Co-Founders role filter. */
function roleForNeed(need: string): string | undefined {
  if (/ml|machine|data/i.test(need)) return "Data & AI";
  if (/dev|engineer/i.test(need)) return "Developer";
  if (/design/i.test(need)) return "Designer";
  if (/growth|sales|market/i.test(need)) return "Marketing";
  if (/ops|advis|co-?founder/i.test(need)) return "Business";
  return undefined;
}

const toggleIn = (list: string[], id: string) =>
  list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function timeAgo(ts: number) {
  const days = Math.max(0, Math.floor((Date.now() - ts) / DAY));
  if (days < 1) return "today";
  if (days < 7) return `${days}d ago`;
  if (days < 30) return `${Math.floor(days / 7)}w ago`;
  return `${Math.floor(days / 30)}mo ago`;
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
        className="my-auto w-full max-w-lg rounded-lg border bg-card p-6 shadow-2xl sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}

/* ---------------- Page ---------------- */

function DiscoverPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();

  const category = search.category ?? "All";
  const stage = search.stage ?? "All";
  const sort = search.sort ?? "Newest";
  const roleFilter = search.role ?? "Any role";

  const [query, setQuery] = useState(search.q ?? "");
  const [userStartups, setUserStartups] = useStored<Startup[]>("sl_user_startups", []);
  const [liked, setLiked] = useStored<string[]>("sl_discover_liked", []);
  const [following, setFollowing] = useStored<string[]>("sl_discover_following", []);
  const [saved, setSaved] = useStored<string[]>("sl_discover_saved", []);
  const [requests, setRequests] = useStored<JoinRequest[]>("sl_join_requests", []);
  const [deletedIds, setDeletedIds] = useStored<string[]>("sl_deleted_startups", []);

  const [savedOnly, setSavedOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [prefill, setPrefill] = useState<{ name?: string; desc?: string; category?: string } | null>(null);
  const [visible, setVisible] = useState(PAGE_SIZE);

  const all = useMemo(
    () => [...userStartups, ...SEED].filter((s) => !deletedIds.includes(s.id)),
    [userStartups, deletedIds],
  );
  const selected = all.find((s) => s.id === selectedId) ?? null;

  const categories = useMemo(
    () => ["All", ...Array.from(new Set(all.map((s) => s.category)))],
    [all],
  );

  /* Keep the URL in sync so searches and filters can be shared. */
  const setParam = (patch: Record<string, string | undefined>) =>
    navigate({ to: "/discover", search: (prev) => ({ ...prev, ...patch }), replace: true });

  useEffect(() => {
    const next = query.trim() || undefined;
    if (next === search.q) return;
    setParam({ q: next });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  useEffect(() => {
    setVisible(PAGE_SIZE);
  }, [query, category, stage, sort, roleFilter, savedOnly]);

  /* "/discover?create=1" (for example from the header button) opens the Create Startup form. */
  useEffect(() => {
    if (search.create === "1") {
      setPrefill({ name: search.newName, desc: search.newDesc, category: search.newCategory });
      setCreating(true);
      setParam({ create: undefined, newName: undefined, newDesc: undefined, newCategory: undefined });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search.create]);

  const likesFor = (s: Startup) => s.likes + (liked.includes(s.id) ? 1 : 0);

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const roleRe = roleFilter === "Any role" ? null : ROLE_FILTERS[roleFilter];
    return all
      .filter((s) => {
        const matchesQuery =
          !needle ||
          s.name.toLowerCase().includes(needle) ||
          s.desc.toLowerCase().includes(needle) ||
          s.author.toLowerCase().includes(needle) ||
          s.category.toLowerCase().includes(needle) ||
          s.needs.some((n) => n.toLowerCase().includes(needle));
        const matchesCategory = category === "All" || s.category === category;
        const matchesStage = stage === "All" || s.stage === stage;
        const matchesRole = !roleRe || s.needs.some((n) => roleRe.test(n));
        const matchesSaved = !savedOnly || saved.includes(s.id);
        return matchesQuery && matchesCategory && matchesStage && matchesRole && matchesSaved;
      })
      .sort((a, b) => {
        if (sort === "Most Liked") return likesFor(b) - likesFor(a);
        if (sort === "Biggest Team") return b.team - a.team;
        return b.createdAt - a.createdAt;
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, query, category, stage, sort, roleFilter, savedOnly, saved, liked]);

  const shown = results.slice(0, visible);

  const resetFilters = () => {
    setQuery("");
    setSavedOnly(false);
    navigate({ to: "/discover", search: {}, replace: true });
  };

  const surprise = () => {
    const pick = all[Math.floor(Math.random() * all.length)]!;
    setSelectedId(pick.id);
    toast("Inspire me", { description: `Here's ${pick.name} — ${pick.category}` });
  };

  const requestFor = (id: string) => requests.find((r) => r.startupId === id);

  const sendRequest = (startup: Startup, role: string, message: string) => {
    setRequests((list) => [
      { startupId: startup.id, role, message, at: Date.now() },
      ...list.filter((r) => r.startupId !== startup.id),
    ]);
    toast.success(`Request sent to join ${startup.name}`);
  };

  const publish = (s: Startup) => {
    setUserStartups((list) => [s, ...list]);
    setCreating(false);
    setPrefill(null);
    resetFilters();
    toast.success(`${s.name} is now live on Discover`);
  };

  const deleteStartup = (s: Startup) => {
    if (s.mine) {
      setUserStartups((list) => list.filter((x) => x.id !== s.id));
    } else {
      setDeletedIds((ids) => (ids.includes(s.id) ? ids : [...ids, s.id]));
    }
    setSelectedId(null);
    toast.success(`${s.name} deleted`);
  };

  const restoreDeleted = () => {
    setDeletedIds([]);
    toast.success("Deleted startups restored");
  };

  return (
    <div className="bg-mesh min-h-screen font-sans text-foreground">
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <span className="text-sm font-semibold text-primary">Discover Startups</span>
        <h1 className="font-display mt-2 text-4xl font-extrabold tracking-tight sm:text-5xl">
          Explore Ideas & <span className="text-gradient">Join Teams</span>
        </h1>
        <p className="mt-3 max-w-xl text-muted-foreground">
          Find exciting startups to join, follow, or get inspired by
        </p>

        {/* Trending searches */}
        <div className="mt-6 flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1 text-xs font-semibold text-muted-foreground">
            <Flame className="h-3.5 w-3.5 text-brand-orange" /> Trending:
          </span>
          {["Sustainability", "EdTech", "Designer", "Co-founder", "FinTech"].map((t) => (
            <button
              key={t}
              onClick={() => setQuery(t)}
              className="rounded-full border px-3 py-1 text-xs font-medium hover:border-primary hover:text-primary"
            >
              {t}
            </button>
          ))}
        </div>

        {/* Filters */}
        <div className="mt-4 flex flex-col gap-3 rounded-lg border bg-card p-4 shadow-sm">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search startups"
              placeholder="Search ideas, founders, or roles needed"
              className="h-10 w-full rounded-lg border bg-background pl-9 pr-4 text-sm outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring"
            />
          </div>
          <div className="flex flex-wrap gap-3">
            <label className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              Category
              <select
                value={category}
                onChange={(e) => setParam({ category: e.target.value === "All" ? undefined : e.target.value })}
                className="h-10 rounded-lg border bg-background px-3 text-sm text-foreground outline-none"
              >
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              Stage
              <select
                value={stage}
                onChange={(e) => setParam({ stage: e.target.value === "All" ? undefined : e.target.value })}
                className="h-10 rounded-lg border bg-background px-3 text-sm text-foreground outline-none"
              >
                {STAGES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              Looking for
              <select
                value={roleFilter}
                onChange={(e) => setParam({ role: e.target.value === "Any role" ? undefined : e.target.value })}
                className="h-10 rounded-lg border bg-background px-3 text-sm text-foreground outline-none"
              >
                {ROLE_FILTER_NAMES.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              Sort by
              <select
                value={sort}
                onChange={(e) => setParam({ sort: e.target.value === "Newest" ? undefined : e.target.value })}
                className="h-10 rounded-lg border bg-background px-3 text-sm text-foreground outline-none"
              >
                {SORTS.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            onClick={() => setSavedOnly((v) => !v)}
            aria-pressed={savedOnly}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold hover:bg-accent ${savedOnly ? "border-primary text-primary" : ""}`}
          >
            <Bookmark className="h-4 w-4" /> Saved ({saved.length})
          </button>
          <button onClick={surprise} className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold hover:bg-accent">
            <Shuffle className="h-4 w-4" /> Inspire me
          </button>
          <button onClick={resetFilters} className="rounded-lg border px-3 py-2 text-sm font-semibold hover:bg-accent">
            Reset filters
          </button>
          {deletedIds.length > 0 && (
            <button onClick={restoreDeleted} className="rounded-lg border px-3 py-2 text-sm font-semibold hover:bg-accent">
              Restore deleted ({deletedIds.length})
            </button>
          )}
        </div>

        <div className="mt-6 flex items-center justify-between">
          <p className="text-sm text-muted-foreground" aria-live="polite">
            <span className="font-bold text-foreground">{results.length}</span>{" "}
            {results.length === 1 ? "startup" : "startups"} found
          </p>
          <button
            onClick={() => setCreating(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="h-4 w-4" /> Create Startup
          </button>
        </div>

        {results.length === 0 ? (
          <div className="mt-16 rounded-lg border border-dashed bg-card p-16 text-center">
            <p className="font-display text-lg font-bold">
              {savedOnly ? "No saved startups yet" : "0 startups found"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {savedOnly
                ? "Tap the bookmark on a startup to keep it here."
                : "Try a different search or filter — or create your own!"}
            </p>
            <div className="mt-5 flex justify-center gap-3">
              <button onClick={resetFilters} className="rounded-lg border px-4 py-2 text-sm font-semibold hover:bg-accent">
                Clear all filters
              </button>
              <button
                onClick={() => setCreating(true)}
                className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
              >
                Create Startup
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {shown.map((s) => (
                <div
                  key={s.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedId(s.id)}
                  onKeyDown={(e) => e.key === "Enter" && setSelectedId(s.id)}
                  className="cursor-pointer rounded-lg border bg-card p-6 text-left shadow-sm transition-all hover:-translate-y-1 hover:border-primary hover:shadow-xl"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-brand-purple to-brand-pink font-display text-lg font-bold text-primary-foreground">
                      {s.initial}
                    </span>
                    <div className="flex-1">
                      <h3 className="font-display font-bold">
                        {s.name}
                        {s.mine && (
                          <span className="ml-2 rounded bg-accent px-1.5 py-0.5 text-[10px] font-semibold text-accent-foreground">
                            Yours
                          </span>
                        )}
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        by {s.author} • {timeAgo(s.createdAt)}
                      </p>
                    </div>
                    <button
                      aria-label={saved.includes(s.id) ? `Unsave ${s.name}` : `Save ${s.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        const wasSaved = saved.includes(s.id);
                        setSaved((l) => toggleIn(l, s.id));
                        toast.success(wasSaved ? `Removed ${s.name} from saved` : `Saved ${s.name}`);
                      }}
                      className={`flex h-8 w-8 items-center justify-center rounded-lg border hover:bg-accent ${saved.includes(s.id) ? "border-primary text-primary" : ""}`}
                    >
                      <Bookmark className={`h-4 w-4 ${saved.includes(s.id) ? "fill-current" : ""}`} />
                    </button>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <span className="rounded-full bg-secondary px-3 py-0.5 text-xs font-semibold text-secondary-foreground">{s.stage}</span>
                    <span className="rounded-full border px-2.5 py-0.5 text-xs font-medium text-muted-foreground">{s.category}</span>
                  </div>
                  <p className="mt-4 text-sm text-muted-foreground">{s.desc}</p>
                  <p className="mt-3 text-xs text-muted-foreground">
                    Looking for:{" "}
                    <span className="font-semibold text-foreground">{s.needs.length ? s.needs.join(", ") : "No open roles"}</span>
                  </p>
                  <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" /> {plural(s.team, "person", "people")}
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setLiked((l) => toggleIn(l, s.id));
                      }}
                      aria-label={`Like ${s.name}`}
                      aria-pressed={liked.includes(s.id)}
                      className={`flex items-center gap-1 rounded-full border px-2.5 py-1 hover:bg-accent ${liked.includes(s.id) ? "border-brand-pink text-brand-pink" : ""}`}
                    >
                      <Heart className={`h-3.5 w-3.5 ${liked.includes(s.id) ? "fill-current" : ""}`} /> {likesFor(s)}
                    </button>
                  </div>
                  <div className="mt-5 flex gap-2">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        const isFollowing = following.includes(s.id);
                        setFollowing((l) => toggleIn(l, s.id));
                        toast.success(isFollowing ? `Unfollowed ${s.name}` : `Now following ${s.name}`);
                      }}
                      className={`flex-1 rounded-lg border py-2 text-sm font-semibold hover:bg-accent ${following.includes(s.id) ? "border-primary text-primary" : ""}`}
                    >
                      {following.includes(s.id) ? "Following" : "Follow"}
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedId(s.id);
                      }}
                      className="flex-1 rounded-lg bg-primary py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
                    >
                      View
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {results.length > visible && (
              <div className="mt-8 text-center">
                <button
                  onClick={() => setVisible((v) => v + PAGE_SIZE)}
                  className="rounded-lg border px-5 py-2.5 text-sm font-semibold hover:bg-accent"
                >
                  Load more ({results.length - visible} remaining)
                </button>
              </div>
            )}
          </>
        )}

        {selected && (
          <StartupModal
            startup={selected}
            likes={likesFor(selected)}
            request={requestFor(selected.id)}
            onSend={(role, message) => sendRequest(selected, role, message)}
            onDelete={() => deleteStartup(selected)}
            onClose={() => setSelectedId(null)}
          />
        )}

        {creating && (
          <CreateStartupModal
            initial={prefill}
            onPublish={publish}
            onClose={() => {
              setCreating(false);
              setPrefill(null);
            }}
          />
        )}
      </main>
      <SiteFooter />
    </div>
  );
}

/* ---------------- Startup details + Request to join ---------------- */

function StartupModal({
  startup,
  likes,
  request,
  onSend,
  onDelete,
  onClose,
}: {
  startup: Startup;
  likes: number;
  request?: JoinRequest;
  onSend: (role: string, message: string) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const [joining, setJoining] = useState(false);
  const [role, setRole] = useState(startup.needs[0] ?? "Co-founder");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const roles = startup.needs.length ? startup.needs : ["Co-founder"];
  const pitchId = useMemo(() => findPitchId(startup.name), [startup.name]);

  const submit = () => {
    if (message.trim().length < 10) {
      setError("Tell the founder a little about yourself (at least 10 characters).");
      return;
    }
    onSend(role, message.trim());
    setJoining(false);
    setMessage("");
    setError("");
  };

  return (
    <Modal onClose={onClose}>
      <div className="flex items-center gap-3">
        <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-brand-purple to-brand-pink font-display text-lg font-bold text-primary-foreground">
          {startup.initial}
        </span>
        <div className="flex-1">
          <h2 className="font-display text-xl font-bold">{startup.name}</h2>
          <p className="text-xs text-muted-foreground">
            by {startup.author} • {startup.stage} • {startup.category}
          </p>
        </div>
        <button onClick={onClose} aria-label="Close" className="rounded-lg border p-2 hover:bg-accent">
          <X className="h-4 w-4" />
        </button>
      </div>

      <p className="mt-5 text-sm text-muted-foreground">{startup.desc}</p>
      <p className="mt-4 text-sm">
        <span className="text-muted-foreground">Roles open:</span>{" "}
        <span className="font-semibold">{startup.needs.length ? startup.needs.join(", ") : "None right now"}</span>
      </p>
      <div className="mt-5 flex items-center gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1">
          <Users className="h-3.5 w-3.5" /> {plural(startup.team, "person", "people")}
        </span>
        <span className="flex items-center gap-1">
          <Heart className="h-3.5 w-3.5" /> {plural(likes, "like", "likes")}
        </span>
      </div>

      {request && !joining && (
        <div className="mt-5 rounded-lg border border-primary/30 bg-accent/40 p-3 text-sm">
          <p className="flex items-center gap-1.5 font-semibold">
            <Check className="h-4 w-4 text-primary" /> Request sent as {request.role}
          </p>
          <p className="mt-1 text-muted-foreground">"{request.message}"</p>
        </div>
      )}

      {joining && (
        <div className="mt-5 space-y-3">
          <label className="block text-xs font-medium text-muted-foreground">
            Role you want to join as
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border bg-background px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring"
            >
              {roles.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-medium text-muted-foreground">
            Message to the founder
            <textarea
              rows={4}
              value={message}
              onChange={(e) => {
                setMessage(e.target.value);
                setError("");
              }}
              placeholder="Who are you, what can you build, and why does this idea excite you?"
              className="mt-1 w-full rounded-lg border bg-background p-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring"
            />
          </label>
          {error && <p className="text-xs font-medium text-destructive">{error}</p>}
          <div className="flex gap-2">
            <button
              onClick={submit}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-primary py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
            >
              <Send className="h-4 w-4" /> Send request
            </button>
            <button
              onClick={() => {
                setJoining(false);
                setError("");
              }}
              className="rounded-lg border px-4 py-2.5 text-sm font-semibold hover:bg-accent"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {!joining && (
        <div className="mt-7 flex flex-wrap gap-3">
          <button
            onClick={() => setJoining(true)}
            className="flex-1 rounded-lg bg-primary py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
          >
            {request ? "Update request" : "Request to Join"}
          </button>

          <Link
            to="/co-founders"
            search={{ role: roleForNeed(startup.needs[0] ?? "Co-founder") }}
            className="flex-1 rounded-lg border py-2.5 text-center text-sm font-semibold hover:bg-accent"
          >
            Find teammates
          </Link>
          {pitchId && (
            <Link
              to="/startup-tv"
              search={{ pitch: pitchId }}
              className="flex-1 rounded-lg border py-2.5 text-center text-sm font-semibold hover:bg-accent"
            >
              Watch pitch
            </Link>
          )}
          <button
            onClick={onDelete}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border py-2.5 text-sm font-semibold text-destructive hover:bg-accent"
          >
            <Trash2 className="h-4 w-4" /> Delete startup
          </button>
          <button onClick={onClose} className="w-full rounded-lg border py-2.5 text-sm font-semibold hover:bg-accent">
            Close
          </button>
        </div>
      )}
    </Modal>
  );
}

/* ---------------- Create startup ---------------- */

function CreateStartupModal({
  initial,
  onPublish,
  onClose,
}: {
  initial?: { name?: string; desc?: string; category?: string } | null;
  onPublish: (s: Startup) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState((initial?.name ?? "").slice(0, 40));
  const [desc, setDesc] = useState((initial?.desc ?? "").slice(0, 280));
  const [category, setCategory] = useState(
    initial?.category && CATEGORY_OPTIONS.includes(initial.category) ? initial.category : CATEGORY_OPTIONS[0]!,
  );
  const [stage, setStage] = useState("Idea");
  const [team, setTeam] = useState(1);
  const [needs, setNeeds] = useState<string[]>([]);
  const [errors, setErrors] = useState<{ name?: string; desc?: string }>({});

  const submit = () => {
    const next: { name?: string; desc?: string } = {};
    if (name.trim().length < 2) next.name = "Give your startup a name.";
    if (desc.trim().length < 20) next.desc = "Describe it in at least 20 characters so people understand it.";
    setErrors(next);
    if (next.name || next.desc) return;

    const cleanName = name.trim();
    onPublish({
      id: `user-${Date.now()}`,
      initial: cleanName[0]!.toUpperCase(),
      name: cleanName,
      author: "You",
      stage,
      category,
      desc: desc.trim(),
      team: Math.max(1, Math.min(50, Math.round(team) || 1)),
      likes: 0,
      createdAt: Date.now(),
      needs,
      mine: true,
    });
  };

  return (
    <Modal onClose={onClose}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold">Create your startup</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            It appears on Discover right away so people can follow it and ask to join.
          </p>
        </div>
        <button onClick={onClose} aria-label="Close" className="rounded-lg border p-2 hover:bg-accent">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-5 space-y-4">
        <label className="block text-xs font-medium text-muted-foreground">
          Startup name
          <input
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setErrors((x) => ({ ...x, name: undefined }));
            }}
            maxLength={40}
            placeholder="e.g. FreshRoute"
            className="mt-1 h-10 w-full rounded-lg border bg-background px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring"
          />
          {errors.name && <span className="mt-1 block text-xs text-destructive">{errors.name}</span>}
        </label>

        <label className="block text-xs font-medium text-muted-foreground">
          What does it do, and for whom?
          <textarea
            rows={3}
            value={desc}
            onChange={(e) => {
              setDesc(e.target.value);
              setErrors((x) => ({ ...x, desc: undefined }));
            }}
            maxLength={280}
            placeholder="One or two sentences that explain the problem and who it helps."
            className="mt-1 w-full rounded-lg border bg-background p-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring"
          />
          <span className="mt-1 flex justify-between">
            <span className="text-destructive">{errors.desc}</span>
            <span>{desc.length}/280</span>
          </span>
        </label>

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-xs font-medium text-muted-foreground">
            Category
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border bg-background px-2 text-sm text-foreground outline-none"
            >
              {CATEGORY_OPTIONS.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="text-xs font-medium text-muted-foreground">
            Stage
            <select
              value={stage}
              onChange={(e) => setStage(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border bg-background px-2 text-sm text-foreground outline-none"
            >
              {STAGES.filter((s) => s !== "All").map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label className="text-xs font-medium text-muted-foreground">
            Team size
            <input
              type="number"
              min={1}
              max={50}
              value={team}
              onChange={(e) => setTeam(Number(e.target.value))}
              className="mt-1 h-10 w-full rounded-lg border bg-background px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring"
            />
          </label>
        </div>

        <div>
          <p className="text-xs font-medium text-muted-foreground">Roles you are looking for</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {ROLE_OPTIONS.map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={needs.includes(r)}
                onClick={() => setNeeds((n) => toggleIn(n, r))}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                  needs.includes(r) ? "border-primary bg-primary text-primary-foreground" : "hover:bg-accent"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-7 flex flex-wrap gap-3">
        <button
          onClick={submit}
          className="flex-1 rounded-lg bg-primary py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          Publish startup
        </button>
        <button onClick={onClose} className="rounded-lg border px-5 py-2.5 text-sm font-semibold hover:bg-accent">
          Cancel
        </button>
      </div>
      <p className="mt-4 text-center text-xs text-muted-foreground">
        Not sure the idea works yet?{" "}
        <Link
          to="/validate"
          search={{ title: name.trim() || undefined, desc: desc.trim() || undefined, category }}
          className="font-semibold text-primary hover:underline"
        >
          Validate it first
        </Link>
      </p>
    </Modal>
  );
}