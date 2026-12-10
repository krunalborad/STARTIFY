import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Upload,
  Play,
  FileText,
  Image as ImageIcon,
  Video,
  Tv,
  Heart,
  MessageCircle,
  Trophy,
  Link2,
  Sparkles,
  Loader2,
  Download,
  Trash2,
  Pencil,
  Share2,
  X,
  Search,
} from "lucide-react";
import { SiteHeader, SiteFooter, useStoredUser } from "@/components/site-chrome";
import { toast } from "sonner";

export const Route = createFileRoute("/startup-tv")({
  validateSearch: (search: Record<string, unknown>): { pitch?: string } => ({
    pitch: typeof search["pitch"] === "string" && search["pitch"] ? (search["pitch"] as string) : undefined,
  }),
  head: () => ({
    meta: [
      { title: "StartupTV — Pitch Hub for Founders" },
      { name: "description", content: "Watch, score and comment on startup pitches. Share your pitch video, deck or images and get investor-style feedback." },
      { property: "og:title", content: "StartupTV — Pitch Hub for Founders" },
      { property: "og:description", content: "Watch, score and comment on startup pitches and get investor-style feedback." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: StartupTVPage,
});

/* ---------------- Types & constants ---------------- */

const CRITERIA = [
  { id: "problem", label: "Problem", hint: "Is the pain real and clear?" },
  { id: "solution", label: "Solution", hint: "Does it solve the problem well?" },
  { id: "market", label: "Market", hint: "Is the opportunity big enough?" },
  { id: "team", label: "Team", hint: "Can these people pull it off?" },
  { id: "delivery", label: "Delivery", hint: "Was the pitch clear and convincing?" },
] as const;
type Criterion = (typeof CRITERIA)[number]["id"];

type Comment = { id: string; author: string; text: string; at: number; mine?: boolean };
type FileRef = { name: string; size: number; key: string; type: string };

type Pitch = {
  id: string;
  title: string;
  founder: string;
  description: string;
  category: string;
  stage: string;
  startupName: string;
  videoLink: string;
  videoFile: FileRef | null;
  docs: FileRef[];
  images: FileRef[];
  createdAt: number;
  sample?: boolean;
  mine?: boolean;
  likes: number;
  liked: boolean;
  scores: Record<Criterion, number[]>;
  myScores: Partial<Record<Criterion, number>>;
  comments: Comment[];
};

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

const DAY = 24 * 60 * 60 * 1000;
const BASE = new Date("2026-12-06T00:00:00Z").getTime();

const VIDEO_MAX = 150 * 1024 * 1024;
const DOC_MAX = 25 * 1024 * 1024;
const IMAGE_MAX = 8 * 1024 * 1024;
const MAX_DOCS = 5;
const MAX_IMAGES = 6;
const PAGE_SIZE = 5;

const STORE_KEY = "sl_pitches2";

const emptyScores = (): Record<Criterion, number[]> => ({
  problem: [],
  solution: [],
  market: [],
  team: [],
  delivery: [],
});

/** Sample pitches so the page is not empty. Scores and comments on them are examples. */
const SEED: Pitch[] = [
  {
    id: "sample-ecotrack",
    title: "EcoTrack: carbon habits that stick",
    founder: "Maya Chen",
    description: "A short pitch on how daily habits can turn into measurable carbon savings for everyday users.",
    category: "Sustainability",
    stage: "MVP",
    startupName: "",
    videoLink: "",
    videoFile: null,
    docs: [],
    images: [],
    createdAt: BASE - 1 * DAY,
    sample: true,
    likes: 12,
    liked: false,
    scores: { problem: [4, 3, 4], solution: [3, 4, 3], market: [3, 3, 4], team: [4, 3, 3], delivery: [3, 4, 3] },
    myScores: {},
    comments: [{ id: "c1", author: "Arjun", text: "Strong problem framing. Show retention numbers next time.", at: BASE - DAY / 2 }],
  },
  {
    id: "sample-skillswap",
    title: "SkillSwap: learn by trading skills",
    founder: "Diego Ruiz",
    description: "A peer-to-peer marketplace where people exchange skills instead of paying for lessons.",
    category: "EdTech",
    stage: "Validation",
    startupName: "",
    videoLink: "",
    videoFile: null,
    docs: [],
    images: [],
    createdAt: BASE - 2 * DAY,
    sample: true,
    likes: 8,
    liked: false,
    scores: { problem: [3, 4], solution: [4, 3], market: [3, 3], team: [3, 4], delivery: [4, 3] },
    myScores: {},
    comments: [],
  },
  {
    id: "sample-medimind",
    title: "MediMind: clinic queues, solved",
    founder: "Priya Nair",
    description: "Smart queueing for small clinics so patients wait less and staff plan better.",
    category: "HealthTech",
    stage: "Idea",
    startupName: "",
    videoLink: "",
    videoFile: null,
    docs: [],
    images: [],
    createdAt: BASE - 3 * DAY,
    sample: true,
    likes: 5,
    liked: false,
    scores: { problem: [4, 3], solution: [3, 3], market: [3, 4], team: [3, 3], delivery: [3, 3] },
    myScores: {},
    comments: [],
  },
];

/* ---------------- Helpers ---------------- */

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

function criterionAvg(p: Pitch, c: Criterion): number | null {
  const mine = p.myScores[c];
  return mean(mine ? [...p.scores[c], mine] : p.scores[c]);
}

function overall(p: Pitch): number | null {
  const avgs = CRITERIA.map((c) => criterionAvg(p, c.id)).filter((x): x is number => x !== null);
  return mean(avgs);
}

function ratingCount(p: Pitch): number {
  return Math.max(...CRITERIA.map((c) => p.scores[c.id].length + (p.myScores[c.id] ? 1 : 0)));
}

/**
 * Ranking score: the scorecard average, pulled gently towards 3 when a pitch has very few ratings,
 * so one lucky 5 cannot beat a pitch that many people scored well. Unrated pitches score 0.
 */
function rankScore(p: Pitch): number {
  const n = ratingCount(p);
  if (n === 0) return 0;
  return (n * (overall(p) ?? 0) + 2 * 3) / (n + 2);
}

const formatSize = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

const formatDate = (ts: number) =>
  new Date(ts).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

function parseVideoLink(raw: string): { provider: string; embed: string } | null {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  const host = u.hostname.replace(/^www\./, "").replace(/^m\./, "");

  let ytId: string | null = null;
  if (host === "youtu.be") ytId = u.pathname.slice(1).split("/")[0] ?? null;
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (u.pathname === "/watch") ytId = u.searchParams.get("v");
    else ytId = u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]{6,})/)?.[1] ?? null;
  }
  if (ytId && /^[\w-]{6,}$/.test(ytId)) return { provider: "YouTube", embed: `https://www.youtube.com/embed/${ytId}` };

  if (host === "vimeo.com") {
    const m = u.pathname.match(/^\/(\d+)/);
    if (m) return { provider: "Vimeo", embed: `https://player.vimeo.com/video/${m[1]}` };
  }
  if (host === "loom.com") {
    const m = u.pathname.match(/^\/(?:share|embed)\/(\w+)/);
    if (m) return { provider: "Loom", embed: `https://www.loom.com/embed/${m[1]}` };
  }
  if (host === "drive.google.com") {
    const m = u.pathname.match(/^\/file\/d\/([\w-]+)/);
    if (m) return { provider: "Google Drive", embed: `https://drive.google.com/file/d/${m[1]}/preview` };
  }
  return null;
}

/* ---------- Files stored on this device (IndexedDB) ---------- */

const DB_NAME = "startify-tv";
const STORE = "files";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("File storage is not available in this browser"));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Could not open file storage"));
  });
}

async function putFile(key: string, file: Blob) {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(file, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("Could not save the file"));
      tx.onabort = () => reject(tx.error ?? new Error("Not enough storage space"));
    });
  } finally {
    db.close();
  }
}

async function getFile(key: string): Promise<Blob | undefined> {
  const db = await openDb();
  try {
    return await new Promise<Blob | undefined>((resolve, reject) => {
      const req = db.transaction(STORE, "readonly").objectStore(STORE).get(key);
      req.onsuccess = () => resolve(req.result as Blob | undefined);
      req.onerror = () => reject(req.error ?? new Error("Could not read the file"));
    });
  } finally {
    db.close();
  }
}

async function deleteFiles(prefix: string) {
  try {
    const db = await openDb();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE, "readwrite");
        tx.objectStore(STORE).delete(IDBKeyRange.bound(prefix, `${prefix}\uffff`));
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  } catch {
    /* ignore cleanup errors */
  }
}

function useFileUrl(key: string | null) {
  const [state, setState] = useState<{ url: string | null; status: "idle" | "loading" | "ready" | "missing" }>({
    url: null,
    status: "idle",
  });

  useEffect(() => {
    if (!key) {
      setState({ url: null, status: "idle" });
      return;
    }
    let alive = true;
    let created: string | null = null;
    setState({ url: null, status: "loading" });
    getFile(key)
      .then((f) => {
        if (!alive) return;
        if (!f) {
          setState({ url: null, status: "missing" });
          return;
        }
        created = URL.createObjectURL(f);
        setState({ url: created, status: "ready" });
      })
      .catch(() => alive && setState({ url: null, status: "missing" }));
    return () => {
      alive = false;
      if (created) URL.revokeObjectURL(created);
    };
  }, [key]);

  return state;
}

async function downloadStored(ref: FileRef) {
  try {
    const blob = await getFile(ref.key);
    if (!blob) {
      toast.error("This file is no longer stored on this device");
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = ref.name;
    a.click();
    URL.revokeObjectURL(url);
  } catch {
    toast.error("Could not download the file");
  }
}

/* ---------- AI ---------- */

async function askAI(system: string, user: string): Promise<string> {
  const res = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ system, messages: [{ role: "user", content: user }] }),
  });
  if (!res.ok) throw new Error((await res.text()) || "AI request failed");
  return (await res.text()).trim();
}

const SLIDE_TITLES: Record<string, string> = {
  problem: "Problem",
  solution: "Solution",
  market: "Market",
  demo: "Product demo",
  model: "Business model",
  competition: "Competition",
  traction: "Traction",
  team: "Team",
  financials: "Financials",
  ask: "Funding ask",
};

function deckContext(): string {
  try {
    const raw = localStorage.getItem("sl_pitch_deck");
    const deck = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    const parts = Object.entries(SLIDE_TITLES)
      .map(([id, title]) => ((deck[id] ?? "").trim() ? `${title}: ${deck[id]!.trim().slice(0, 400)}` : ""))
      .filter(Boolean);
    return parts.join("\n");
  } catch {
    return "";
  }
}

type Review = { score: number; strengths: string[]; improvements: string[]; hook: string };

/* ---------------- Page ---------------- */

type Sort = "latest" | "top" | "liked";

function StartupTVPage() {
  const user = useStoredUser();
  const navigate = useNavigate();
  const search = Route.useSearch();

  const [pitches, setPitches] = useState<Pitch[]>(SEED);
  const [ready, setReady] = useState(false);
  const [currentId, setCurrentId] = useState<string | null>(SEED[0]!.id);

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [sort, setSort] = useState<Sort>("latest");
  const [mineOnly, setMineOnly] = useState(false);
  const [visible, setVisible] = useState(PAGE_SIZE);

  const [editing, setEditing] = useState<Pitch | null>(null);
  const [comment, setComment] = useState("");

  /* Load saved pitches once. */
  useEffect(() => {
    let list = SEED;
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw !== null) list = JSON.parse(raw) as Pitch[];
    } catch {
      /* ignore */
    }
    list = list.map((p) => {
      if (!p.sample) return p;
      const seed = SEED.find((x) => x.id === p.id);
      return seed ? { ...p, scores: seed.scores, likes: seed.likes + (p.liked ? 1 : 0) } : p;
    });
    setPitches(list);
    setReady(true);
    const wanted = search.pitch && list.find((p) => p.id === search.pitch);
    setCurrentId(wanted ? wanted.id : (list[0]?.id ?? null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = useCallback((next: Pitch[]) => {
    setPitches(next);
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(next));
    } catch {
      toast.error("Could not save on this device");
    }
  }, []);

  const select = (id: string) => {
    setCurrentId(id);
    navigate({ to: "/startup-tv", search: { pitch: id }, replace: true });
  };

  const current = pitches.find((p) => p.id === currentId) ?? null;

  useEffect(() => {
    setVisible(PAGE_SIZE);
  }, [query, category, sort, mineOnly]);

  const ordered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = pitches
      .filter((p) => category === "All" || p.category === category)
      .filter((p) => !mineOnly || p.mine)
      .filter(
        (p) =>
          !q ||
          p.title.toLowerCase().includes(q) ||
          p.founder.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.startupName.toLowerCase().includes(q),
      );
    if (sort === "top") return list.sort((a, b) => rankScore(b) - rankScore(a) || b.likes - a.likes);
    if (sort === "liked") return list.sort((a, b) => b.likes - a.likes);
    return list.sort((a, b) => b.createdAt - a.createdAt);
  }, [pitches, query, category, sort, mineOnly]);

  const featured = useMemo(() => {
    if (pitches.length === 0) return null;
    const weekAgo = Date.now() - 7 * DAY;
    const recent = pitches.filter((p) => p.createdAt >= weekAgo);
    const pool = recent.length ? recent : pitches;
    const best = [...pool].sort(
      (a, b) => rankScore(b) - rankScore(a) || b.likes - a.likes || b.createdAt - a.createdAt,
    )[0]!;
    return { pitch: best, weekly: recent.length > 0 };
  }, [pitches]);

  /* Actions on a pitch. */
  const toggleLike = (id: string) =>
    save(pitches.map((p) => (p.id === id ? { ...p, liked: !p.liked, likes: p.likes + (p.liked ? -1 : 1) } : p)));

  const rate = (pitch: Pitch, c: Criterion, score: number) => {
    if (pitch.mine) return;
    const had = pitch.myScores[c];
    const myScores = { ...pitch.myScores };
    if (had === score) delete myScores[c];
    else myScores[c] = score;
    save(pitches.map((p) => (p.id === pitch.id ? { ...p, myScores } : p)));
    if (had !== score && Object.keys(myScores).length === CRITERIA.length) {
      toast.success("Scorecard complete", { description: "You can change any score later." });
    }
  };

  const addComment = () => {
    if (!current || !comment.trim()) return;
    const c: Comment = {
      id: `c${Date.now()}`,
      author: user?.name ?? "You",
      text: comment.trim(),
      at: Date.now(),
      mine: true,
    };
    save(pitches.map((p) => (p.id === current.id ? { ...p, comments: [...p.comments, c] } : p)));
    setComment("");
    toast.success("Feedback posted");
  };

  const deleteComment = (pitchId: string, commentId: string) =>
    save(pitches.map((p) => (p.id === pitchId ? { ...p, comments: p.comments.filter((c) => c.id !== commentId) } : p)));

  const deletePitch = async (p: Pitch) => {
    await deleteFiles(`${p.id}:`);
    const rest = pitches.filter((x) => x.id !== p.id);
    save(rest);
    setCurrentId(rest[0]?.id ?? null);
    navigate({ to: "/startup-tv", search: {}, replace: true });
    toast.success("Pitch deleted");
  };

  const share = async (p: Pitch) => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/startup-tv?pitch=${p.id}`);
      toast.success("Link copied", { description: "It opens this pitch on this device for now." });
    } catch {
      toast.error("Could not copy the link");
    }
  };

  const onPublished = (p: Pitch) => {
    save([p, ...pitches]);
    select(p.id);
    setMineOnly(false);
    setCategory("All");
    setQuery("");
  };

  return (
    <div className="bg-mesh min-h-screen font-sans text-foreground">
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-gradient-to-br from-brand-purple to-brand-pink text-primary-foreground">
            <Tv className="h-6 w-6" />
          </span>
          <div>
            <h1 className="font-display text-4xl font-extrabold tracking-tight">
              Startup<span className="text-gradient">TV</span>
            </h1>
            <p className="text-sm text-muted-foreground">Pitch, watch, score. Get real feedback from founders.</p>
          </div>
        </div>

        {featured && (
          <button
            onClick={() => select(featured.pitch.id)}
            className="mt-8 flex w-full items-center gap-4 rounded-xl border border-primary/40 bg-card p-5 text-left shadow-sm transition-colors hover:bg-accent"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
              <Trophy className="h-5 w-5" />
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-bold uppercase tracking-wide text-primary">
                {featured.weekly ? "Pitch of the week" : "Top pitch"}
              </span>
              <span className="block truncate font-display text-lg font-bold">{featured.pitch.title}</span>
              <span className="block text-sm text-muted-foreground">
                {featured.pitch.founder} · {featured.pitch.likes} likes ·{" "}
                {overall(featured.pitch) !== null
                  ? `${overall(featured.pitch)!.toFixed(1)}/5 from ${ratingCount(featured.pitch)} ${ratingCount(featured.pitch) === 1 ? "rating" : "ratings"}`
                  : "not rated yet"}
              </span>
              <span className="mt-0.5 block text-xs text-muted-foreground">
                Ranked by scorecard average (more ratings count for more), then likes.
              </span>
            </span>
          </button>
        )}

        <div className="mt-6 grid gap-6 lg:grid-cols-5">
          <UploadCard founder={user?.name ?? "You"} onPublished={onPublished} />

          <div className="rounded-lg border bg-card p-6 shadow-sm lg:col-span-3">
            {current ? (
              <PitchView
                pitch={current}
                comment={comment}
                setComment={setComment}
                onLike={() => toggleLike(current.id)}
                onRate={(c, s) => rate(current, c, s)}
                onComment={addComment}
                onDeleteComment={(id) => deleteComment(current.id, id)}
                onShare={() => share(current)}
                onEdit={() => setEditing(current)}
                onDelete={() => void deletePitch(current)}
              />
            ) : (
              <div className="flex aspect-video flex-col items-center justify-center gap-3 rounded-xl bg-secondary text-muted-foreground">
                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-card shadow-md">
                  <Play className="h-7 w-7 text-primary" />
                </span>
                <p className="text-sm font-medium">{ready ? "Publish a pitch to get started" : "Loading pitches…"}</p>
              </div>
            )}

            {/* All pitches */}
            <div className="mt-8">
              <h3 className="font-display text-sm font-bold">All Pitches ({ordered.length})</h3>
              <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto_auto]">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    aria-label="Search pitches"
                    placeholder="Search pitches or founders"
                    className="h-10 w-full rounded-lg border bg-background pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  aria-label="Category"
                  className="h-10 rounded-lg border bg-background px-3 text-sm outline-none"
                >
                  {["All", ...CATEGORIES].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value as Sort)}
                  aria-label="Sort pitches"
                  className="h-10 rounded-lg border bg-background px-3 text-sm outline-none"
                >
                  <option value="latest">Latest</option>
                  <option value="top">Top rated</option>
                  <option value="liked">Most liked</option>
                </select>
              </div>
              <label className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                <input type="checkbox" checked={mineOnly} onChange={(e) => setMineOnly(e.target.checked)} />
                Show only my pitches
              </label>

              <ul className="mt-3 space-y-2">
                {ordered.slice(0, visible).map((p) => {
                  const o = overall(p);
                  return (
                    <li key={p.id}>
                      <button
                        onClick={() => select(p.id)}
                        className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left hover:bg-accent ${current?.id === p.id ? "border-primary" : ""}`}
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                          <Play className="h-4 w-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">
                            {p.title}
                            {p.sample && (
                              <span className="ml-2 rounded bg-accent px-1.5 py-0.5 text-[10px] font-semibold text-accent-foreground">
                                Sample
                              </span>
                            )}
                            {p.mine && (
                              <span className="ml-2 rounded bg-accent px-1.5 py-0.5 text-[10px] font-semibold text-accent-foreground">
                                Yours
                              </span>
                            )}
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {p.founder} · {p.category} · {formatDate(p.createdAt)}
                          </span>
                        </span>
                        <span className="shrink-0 text-xs text-muted-foreground">
                          ♥ {p.likes} · ★ {o !== null ? o.toFixed(1) : "–"}
                        </span>
                      </button>
                    </li>
                  );
                })}
                {ordered.length === 0 && (
                  <li className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                    No pitches match. Try a different search or category.
                  </li>
                )}
              </ul>
              {ordered.length > visible && (
                <button
                  onClick={() => setVisible((v) => v + PAGE_SIZE)}
                  className="mx-auto mt-4 block rounded-lg border px-4 py-2 text-sm font-semibold hover:bg-accent"
                >
                  Load more ({ordered.length - visible} remaining)
                </button>
              )}
            </div>
          </div>
        </div>

        <p className="mt-8 text-center text-xs text-muted-foreground">
          Pitches, scores and uploaded files are saved on this device for now. Other members cannot see them until
          Startify has shared storage.
        </p>
      </main>

      {editing && (
        <EditModal
          pitch={editing}
          onClose={() => setEditing(null)}
          onSave={(updated) => {
            save(pitches.map((p) => (p.id === updated.id ? updated : p)));
            setEditing(null);
            toast.success("Pitch updated");
          }}
        />
      )}
      <SiteFooter />
    </div>
  );
}

/* ---------------- Pitch view ---------------- */

function PitchView({
  pitch,
  comment,
  setComment,
  onLike,
  onRate,
  onComment,
  onDeleteComment,
  onShare,
  onEdit,
  onDelete,
}: {
  pitch: Pitch;
  comment: string;
  setComment: (v: string) => void;
  onLike: () => void;
  onRate: (c: Criterion, score: number) => void;
  onComment: () => void;
  onDeleteComment: (id: string) => void;
  onShare: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const embed = pitch.videoLink ? parseVideoLink(pitch.videoLink) : null;
  const file = useFileUrl(pitch.videoFile ? pitch.videoFile.key : null);
  const o = overall(pitch);
  const count = ratingCount(pitch);

  return (
    <>
      {embed ? (
        <iframe
          src={embed.embed}
          title={`${pitch.title} (${embed.provider})`}
          className="aspect-video w-full rounded-xl bg-black"
          allow="accelerometer; autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
          referrerPolicy="strict-origin-when-cross-origin"
        />
      ) : pitch.videoFile && file.url ? (
        <video src={file.url} controls className="aspect-video w-full rounded-xl bg-black" />
      ) : (
        <div className="flex aspect-video flex-col items-center justify-center gap-3 rounded-xl bg-secondary px-6 text-center text-muted-foreground">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-card shadow-md">
            {file.status === "loading" ? (
              <Loader2 className="h-7 w-7 animate-spin text-primary" />
            ) : (
              <Play className="h-7 w-7 text-primary" />
            )}
          </span>
          <p className="font-display text-base font-bold text-foreground">{pitch.title}</p>
          <p className="text-sm">
            {file.status === "loading"
              ? "Loading video…"
              : pitch.videoFile && file.status === "missing"
                ? "This video is no longer stored on this device."
                : pitch.sample
                  ? "Sample pitch with no video."
                  : "No video added. Read the pitch below."}
          </p>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-xl font-bold">{pitch.title}</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {pitch.founder} · {formatDate(pitch.createdAt)}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold">{pitch.stage}</span>
            <span className="rounded-full border px-2.5 py-0.5 text-xs text-muted-foreground">{pitch.category}</span>
            {pitch.startupName && (
              <span className="rounded-full border px-2.5 py-0.5 text-xs text-muted-foreground">{pitch.startupName}</span>
            )}
            {pitch.sample && (
              <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-accent-foreground">
                Sample pitch
              </span>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={onLike}
            aria-pressed={pitch.liked}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-semibold hover:bg-accent ${pitch.liked ? "border-primary text-primary" : ""}`}
          >
            <Heart className={`h-4 w-4 ${pitch.liked ? "fill-current" : ""}`} /> {pitch.likes}
          </button>
          <button
            onClick={onShare}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-semibold hover:bg-accent"
          >
            <Share2 className="h-4 w-4" /> Share
          </button>
          {pitch.mine && (
            <>
              <button
                onClick={onEdit}
                className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-semibold hover:bg-accent"
              >
                <Pencil className="h-4 w-4" /> Edit
              </button>
              <button
                onClick={onDelete}
                className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-semibold text-destructive hover:bg-accent"
              >
                <Trash2 className="h-4 w-4" /> Delete
              </button>
            </>
          )}
        </div>
      </div>

      {pitch.description && <p className="mt-4 text-sm text-muted-foreground">{pitch.description}</p>}

      {(pitch.docs.length > 0 || pitch.images.length > 0) && (
        <div className="mt-5 space-y-4">
          {pitch.docs.length > 0 && (
            <div>
              <h3 className="font-display text-sm font-bold">Documents</h3>
              <ul className="mt-2 space-y-1.5">
                {pitch.docs.map((d) => (
                  <li key={d.key} className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm">
                    <FileText className="h-4 w-4 shrink-0 text-primary" />
                    <span className="min-w-0 flex-1 truncate">{d.name}</span>
                    <span className="text-xs text-muted-foreground">{formatSize(d.size)}</span>
                    <button
                      onClick={() => void downloadStored(d)}
                      aria-label={`Download ${d.name}`}
                      className="rounded-lg border p-1.5 hover:bg-accent"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {pitch.images.length > 0 && (
            <div>
              <h3 className="font-display text-sm font-bold">Images</h3>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {pitch.images.map((img) => (
                  <ImageThumb key={img.key} image={img} />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Investor scorecard */}
      <div className="mt-6 rounded-xl border p-4">
        <div className="flex items-baseline justify-between">
          <h3 className="font-display text-sm font-bold">Investor scorecard</h3>
          <span className="text-xs text-muted-foreground">
            {o !== null ? `${o.toFixed(1)}/5 overall · ${count} ${count === 1 ? "rating" : "ratings"}` : "Not rated yet"}
          </span>
        </div>
        {pitch.mine && (
          <p className="mt-1 text-xs text-muted-foreground">
            Scores come from other founders. You cannot score your own pitch. Open a sample pitch to try the scorecard.
          </p>
        )}
        <ul className="mt-3 space-y-3">
          {CRITERIA.map((c) => {
            const avgVal = criterionAvg(pitch, c.id);
            const mine = pitch.myScores[c.id];
            return (
              <li key={c.id}>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium">{c.label}</p>
                    <p className="text-xs text-muted-foreground">{c.hint}</p>
                  </div>
                  <div className="flex items-center gap-1" role="group" aria-label={`Your ${c.label} score`}>
                    {[1, 2, 3, 4, 5].map((s) => (
                      <button
                        key={s}
                        disabled={pitch.mine}
                        onClick={() => onRate(c.id, s)}
                        aria-label={`${c.label}: ${s} out of 5`}
                        aria-pressed={mine === s}
                        className={`h-7 w-7 rounded-lg border text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${
                          mine === s ? "border-primary bg-primary text-primary-foreground" : "hover:bg-accent"
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="mt-1.5 flex items-center gap-2">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${avgVal !== null ? (avgVal / 5) * 100 : 0}%` }}
                    />
                  </div>
                  <span className="w-8 text-right text-xs text-muted-foreground">
                    {avgVal !== null ? avgVal.toFixed(1) : "–"}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Feedback */}
      <div className="mt-5 rounded-xl border p-4">
        <h3 className="flex items-center gap-1.5 font-display text-sm font-bold">
          <MessageCircle className="h-4 w-4 text-primary" /> Founder feedback ({pitch.comments.length})
        </h3>
        <ul className="mt-3 space-y-2">
          {pitch.comments.length === 0 && (
            <li className="text-sm text-muted-foreground">No feedback yet. Be the first.</li>
          )}
          {pitch.comments.map((c) => (
            <li key={c.id} className="flex items-start gap-2 rounded-lg bg-secondary px-3 py-2 text-sm">
              <div className="min-w-0 flex-1">
                <span className="font-semibold">{c.author}</span>{" "}
                <span className="text-xs text-muted-foreground">{formatDate(c.at)}</span>
                <p className="mt-0.5 whitespace-pre-line">{c.text}</p>
              </div>
              {c.mine && (
                <button
                  onClick={() => onDeleteComment(c.id)}
                  aria-label="Delete your comment"
                  className="rounded-lg p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </li>
          ))}
        </ul>
        <div className="mt-3 flex gap-2">
          <input
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && onComment()}
            maxLength={500}
            aria-label="Your feedback"
            placeholder="Give constructive feedback..."
            className="h-10 flex-1 rounded-lg border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
          <button
            onClick={onComment}
            className="rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
          >
            Post
          </button>
        </div>
      </div>
    </>
  );
}

function ImageThumb({ image }: { image: FileRef }) {
  const { url, status } = useFileUrl(image.key);
  if (url) {
    return (
      <a href={url} target="_blank" rel="noreferrer" className="block">
        <img src={url} alt={image.name} className="aspect-video w-full rounded-lg border object-cover" />
      </a>
    );
  }
  return (
    <div className="flex aspect-video items-center justify-center rounded-lg border bg-secondary text-xs text-muted-foreground">
      {status === "missing" ? "Not stored" : "Loading…"}
    </div>
  );
}

/* ---------------- Upload card ---------------- */

const fieldClass =
  "w-full rounded-lg border bg-background px-3 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring";

function FilePicker({
  icon: Icon,
  label,
  hint,
  accept,
  multiple,
  onPick,
}: {
  icon: typeof Video;
  label: string;
  hint: string;
  accept: string;
  multiple?: boolean;
  onPick: (files: File[]) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={ref}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (files.length) onPick(files);
        }}
      />
      <button
        type="button"
        onClick={() => ref.current?.click()}
        className="flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed bg-background px-3 py-5 text-center transition-colors hover:border-primary hover:bg-accent"
      >
        <Icon className="h-6 w-6 text-primary" />
        <span className="text-sm font-semibold">{label}</span>
        <span className="text-xs text-muted-foreground">{hint}</span>
      </button>
    </>
  );
}

function UploadCard({ founder, onPublished }: { founder: string; onPublished: (p: Pitch) => void }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]!);
  const [stage, setStage] = useState("Idea");
  const [startupName, setStartupName] = useState("");
  const [videoLink, setVideoLink] = useState("");
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [docFiles, setDocFiles] = useState<File[]>([]);
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [publishing, setPublishing] = useState(false);
  const [startups, setStartups] = useState<string[]>([]);

  const [script, setScript] = useState("");
  const [review, setReview] = useState<Review | null>(null);
  const [aiBusy, setAiBusy] = useState<"script" | "review" | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("sl_user_startups");
      const list = raw ? (JSON.parse(raw) as { name: string }[]) : [];
      setStartups(list.map((s) => s.name));
    } catch {
      /* ignore */
    }
  }, []);

  const clearError = (k: string) => setErrors((e) => ({ ...e, [k]: "" }));

  const pickVideo = (files: File[]) => {
    const f = files[0]!;
    if (!f.type.startsWith("video/")) {
      toast.error("Choose a video file");
      return;
    }
    if (f.size > VIDEO_MAX) {
      toast.error(`Video is too large. The limit is ${formatSize(VIDEO_MAX)}.`, {
        description: "Upload it to YouTube, Vimeo or Loom and paste the link instead.",
      });
      return;
    }
    setVideoFile(f);
    clearError("media");
  };

  const pickDocs = (files: File[]) => {
    const ok = files.filter((f) => {
      if (f.size > DOC_MAX) {
        toast.error(`${f.name} is larger than ${formatSize(DOC_MAX)}`);
        return false;
      }
      return true;
    });
    setDocFiles((cur) => {
      const next = [...cur, ...ok];
      if (next.length > MAX_DOCS) toast.error(`You can add up to ${MAX_DOCS} documents`);
      return next.slice(0, MAX_DOCS);
    });
    if (ok.length) clearError("media");
  };

  const pickImages = (files: File[]) => {
    const ok = files.filter((f) => {
      if (!f.type.startsWith("image/")) {
        toast.error(`${f.name} is not an image`);
        return false;
      }
      if (f.size > IMAGE_MAX) {
        toast.error(`${f.name} is larger than ${formatSize(IMAGE_MAX)}`);
        return false;
      }
      return true;
    });
    setImageFiles((cur) => {
      const next = [...cur, ...ok];
      if (next.length > MAX_IMAGES) toast.error(`You can add up to ${MAX_IMAGES} images`);
      return next.slice(0, MAX_IMAGES);
    });
  };

  const baseContext = () => {
    const deck = deckContext();
    return `Title: ${title.trim() || "not set"}
Category: ${category}. Stage: ${stage}.
Description: ${description.trim() || "not written yet"}
${deck ? `Pitch deck notes:\n${deck}` : ""}`;
  };

  const needsContent = () => {
    if (description.trim().length < 20 && !deckContext()) {
      toast.error("Write a short description first (at least 20 characters), or fill in your Pitch Builder deck");
      return true;
    }
    return false;
  };

  const writeScript = async () => {
    if (needsContent()) return;
    setAiBusy("script");
    try {
      const out = await askAI(
        "You are a pitch coach. Write a spoken 60-second pitch script of about 150 words for a founder to read to camera. " +
          "Use five labelled parts with timings: Hook (0-8s), Problem (8-22s), Solution (22-38s), Why now and traction (38-52s), Ask (52-60s). " +
          "Use only facts the founder provided. Where a number or fact is missing, write a bracketed gap like [add your number]. Plain text, no markdown.",
        baseContext(),
      );
      if (!out) throw new Error("Empty reply");
      setScript(out);
    } catch {
      toast.error("Could not write the script. Try again.");
    } finally {
      setAiBusy(null);
    }
  };

  const reviewPitch = async () => {
    if (needsContent()) return;
    setAiBusy("review");
    try {
      let result: Review | null = null;
      for (let attempt = 0; attempt < 2 && !result; attempt++) {
        try {
          const raw = await askAI(
            "You are a tough but fair early-stage investor reviewing the WRITTEN pitch of a founder. Do not flatter. " +
              "Reply with ONLY a JSON object, no markdown fences, with keys: score (integer 1 to 10, where 5 is an average first attempt), " +
              "strengths (array of 2 or 3 short strings), improvements (array of 3 short, specific strings), hook (one stronger opening sentence they could use).",
            baseContext(),
          );
          const s = raw.indexOf("{");
          const e = raw.lastIndexOf("}");
          if (s < 0 || e <= s) throw new Error("bad json");
          const parsed = JSON.parse(raw.slice(s, e + 1)) as Partial<Review>;
          result = {
            score: Math.max(1, Math.min(10, Math.round(Number(parsed.score) || 5))),
            strengths: Array.isArray(parsed.strengths) ? parsed.strengths.filter((x) => typeof x === "string") : [],
            improvements: Array.isArray(parsed.improvements) ? parsed.improvements.filter((x) => typeof x === "string") : [],
            hook: typeof parsed.hook === "string" ? parsed.hook : "",
          };
        } catch {
          /* retry once */
        }
      }
      if (!result) throw new Error("Could not review");
      setReview(result);
    } catch {
      toast.error("Could not review the pitch. Try again.");
    } finally {
      setAiBusy(null);
    }
  };

  const publish = async () => {
    const next: Record<string, string> = {};
    if (title.trim().length < 3) next["title"] = "Add a pitch title.";
    if (description.trim().length < 20) next["description"] = "Describe your startup in at least 20 characters.";
    const link = videoLink.trim();
    if (link && !parseVideoLink(link)) next["link"] = "Paste a YouTube, Vimeo, Loom or Google Drive link.";
    if (!link && !videoFile && docFiles.length === 0) next["media"] = "Add a video link, a video file or a document.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const id = `p${Date.now()}`;
    setPublishing(true);
    try {
      const ref = (file: File, key: string): FileRef => ({ name: file.name, size: file.size, key, type: file.type });
      let video: FileRef | null = null;
      if (videoFile) {
        video = ref(videoFile, `${id}:video`);
        await putFile(video.key, videoFile);
      }
      const docs: FileRef[] = [];
      for (let i = 0; i < docFiles.length; i++) {
        const r = ref(docFiles[i]!, `${id}:doc:${i}`);
        await putFile(r.key, docFiles[i]!);
        docs.push(r);
      }
      const images: FileRef[] = [];
      for (let i = 0; i < imageFiles.length; i++) {
        const r = ref(imageFiles[i]!, `${id}:img:${i}`);
        await putFile(r.key, imageFiles[i]!);
        images.push(r);
      }

      const pitch: Pitch = {
        id,
        title: title.trim(),
        founder,
        description: description.trim(),
        category,
        stage,
        startupName,
        videoLink: link,
        videoFile: video,
        docs,
        images,
        createdAt: Date.now(),
        mine: true,
        likes: 0,
        liked: false,
        scores: emptyScores(),
        myScores: {},
        comments: [],
      };
      onPublished(pitch);

      setTitle("");
      setDescription("");
      setVideoLink("");
      setVideoFile(null);
      setDocFiles([]);
      setImageFiles([]);
      setScript("");
      setReview(null);
      setErrors({});
      toast.success("Pitch published!", { description: `${pitch.title} is now live on StartupTV.` });
    } catch (err) {
      await deleteFiles(`${id}:`);
      toast.error("Could not store your files", {
        description: err instanceof Error ? err.message : "The browser may be out of storage space.",
      });
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="rounded-lg border bg-card p-6 shadow-sm lg:col-span-2">
      <h2 className="font-display text-lg font-bold">Publish Your Startup Pitch</h2>
      <div className="mt-5 space-y-4">
        <div>
          <input
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              clearError("title");
            }}
            maxLength={80}
            placeholder="Pitch title"
            aria-label="Pitch title"
            className={`h-11 ${fieldClass}`}
          />
          {errors["title"] && <p className="mt-1 text-xs text-destructive">{errors["title"]}</p>}
        </div>
        <div>
          <textarea
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              clearError("description");
            }}
            maxLength={600}
            placeholder="Describe your startup in a few sentences..."
            aria-label="Pitch description"
            rows={3}
            className={`px-3 py-2.5 ${fieldClass}`}
          />
          {errors["description"] && <p className="mt-1 text-xs text-destructive">{errors["description"]}</p>}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="text-xs font-medium text-muted-foreground">
            Category
            <select value={category} onChange={(e) => setCategory(e.target.value)} className={`mt-1 h-10 ${fieldClass}`}>
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="text-xs font-medium text-muted-foreground">
            Stage
            <select value={stage} onChange={(e) => setStage(e.target.value)} className={`mt-1 h-10 ${fieldClass}`}>
              {STAGES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </div>

        {startups.length > 0 && (
          <label className="block text-xs font-medium text-muted-foreground">
            Link to your startup (optional)
            <select value={startupName} onChange={(e) => setStartupName(e.target.value)} className={`mt-1 h-10 ${fieldClass}`}>
              <option value="">None</option>
              {startups.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        )}

        {/* AI helpers */}
        <div className="rounded-xl border bg-background p-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold">
            <Sparkles className="h-3.5 w-3.5 text-primary" /> AI pitch helpers
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            They read your description and Pitch Builder notes. They cannot watch your video.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void writeScript()}
              disabled={aiBusy !== null}
              className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold hover:bg-accent disabled:opacity-70"
            >
              {aiBusy === "script" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              Write my 60-second script
            </button>
            <button
              type="button"
              onClick={() => void reviewPitch()}
              disabled={aiBusy !== null}
              className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold hover:bg-accent disabled:opacity-70"
            >
              {aiBusy === "review" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              Review my pitch
            </button>
          </div>

          {script && (
            <div className="mt-3 rounded-lg bg-accent/40 p-3 text-sm">
              <div className="flex items-center justify-between">
                <p className="font-semibold">Your script</p>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(script);
                      toast.success("Script copied");
                    } catch {
                      toast.error("Could not copy the script");
                    }
                  }}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Copy
                </button>
              </div>
              <p className="mt-1 whitespace-pre-line text-muted-foreground">{script}</p>
            </div>
          )}

          {review && (
            <div className="mt-3 rounded-lg bg-accent/40 p-3 text-sm">
              <p className="font-semibold">AI review: {review.score}/10</p>
              {review.strengths.length > 0 && (
                <>
                  <p className="mt-2 text-xs font-semibold">What works</p>
                  <ul className="list-disc pl-5 text-muted-foreground">
                    {review.strengths.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                </>
              )}
              {review.improvements.length > 0 && (
                <>
                  <p className="mt-2 text-xs font-semibold">Improve</p>
                  <ul className="list-disc pl-5 text-muted-foreground">
                    {review.improvements.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                </>
              )}
              {review.hook && (
                <p className="mt-2 text-muted-foreground">
                  <span className="font-semibold text-foreground">Try opening with:</span> {review.hook}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Video */}
        <div>
          <label className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Link2 className="h-3.5 w-3.5" /> Video link (YouTube, Vimeo, Loom or Google Drive)
          </label>
          <input
            value={videoLink}
            onChange={(e) => {
              setVideoLink(e.target.value);
              clearError("link");
              clearError("media");
            }}
            placeholder="https://www.youtube.com/watch?v=..."
            aria-label="Video link"
            className={`mt-1 h-10 ${fieldClass}`}
          />
          {errors["link"] && <p className="mt-1 text-xs text-destructive">{errors["link"]}</p>}
          <p className="mt-1 text-xs text-muted-foreground">
            Recommended. Links work best for videos and keep storage on your device small.
          </p>
        </div>

        {videoFile ? (
          <div className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm">
            <Video className="h-4 w-4 shrink-0 text-primary" />
            <span className="min-w-0 flex-1 truncate">{videoFile.name}</span>
            <span className="text-xs text-muted-foreground">{formatSize(videoFile.size)}</span>
            <button
              type="button"
              onClick={() => setVideoFile(null)}
              aria-label="Remove video file"
              className="rounded-lg p-1 hover:bg-accent"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <FilePicker
            icon={Video}
            label="Or upload a video file"
            hint={`Up to ${formatSize(VIDEO_MAX)}, saved on this device`}
            accept="video/*"
            onPick={pickVideo}
          />
        )}

        <div className="grid grid-cols-2 gap-3">
          <FilePicker
            icon={FileText}
            label="Documents"
            hint={`PDF, Word or PowerPoint, up to ${MAX_DOCS}`}
            accept=".pdf,.doc,.docx,.ppt,.pptx"
            multiple
            onPick={pickDocs}
          />
          <FilePicker
            icon={ImageIcon}
            label="Images"
            hint={`Up to ${MAX_IMAGES}`}
            accept="image/*"
            multiple
            onPick={pickImages}
          />
        </div>

        {(docFiles.length > 0 || imageFiles.length > 0) && (
          <ul className="space-y-1.5">
            {docFiles.map((f, i) => (
              <li key={`d${i}`} className="flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs">
                <FileText className="h-3.5 w-3.5 shrink-0 text-primary" />
                <span className="min-w-0 flex-1 truncate">{f.name}</span>
                <span className="text-muted-foreground">{formatSize(f.size)}</span>
                <button
                  type="button"
                  onClick={() => setDocFiles((l) => l.filter((_, x) => x !== i))}
                  aria-label={`Remove ${f.name}`}
                  className="rounded p-0.5 hover:bg-accent"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
            {imageFiles.map((f, i) => (
              <li key={`i${i}`} className="flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs">
                <ImageIcon className="h-3.5 w-3.5 shrink-0 text-primary" />
                <span className="min-w-0 flex-1 truncate">{f.name}</span>
                <span className="text-muted-foreground">{formatSize(f.size)}</span>
                <button
                  type="button"
                  onClick={() => setImageFiles((l) => l.filter((_, x) => x !== i))}
                  aria-label={`Remove ${f.name}`}
                  className="rounded p-0.5 hover:bg-accent"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {errors["media"] && <p className="text-xs text-destructive">{errors["media"]}</p>}

        <button
          onClick={() => void publish()}
          disabled={publishing}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary py-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-70"
        >
          {publishing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
          {publishing ? "Saving your files…" : "Publish Pitch"}
        </button>
      </div>
    </div>
  );
}

/* ---------------- Edit modal ---------------- */

function EditModal({
  pitch,
  onSave,
  onClose,
}: {
  pitch: Pitch;
  onSave: (p: Pitch) => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(pitch.title);
  const [description, setDescription] = useState(pitch.description);
  const [category, setCategory] = useState(pitch.category);
  const [stage, setStage] = useState(pitch.stage);
  const [videoLink, setVideoLink] = useState(pitch.videoLink);
  const [error, setError] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const submit = () => {
    if (title.trim().length < 3) {
      setError("Add a pitch title.");
      return;
    }
    if (description.trim().length < 20) {
      setError("Describe your startup in at least 20 characters.");
      return;
    }
    const link = videoLink.trim();
    if (link && !parseVideoLink(link)) {
      setError("Paste a YouTube, Vimeo, Loom or Google Drive link.");
      return;
    }
    onSave({ ...pitch, title: title.trim(), description: description.trim(), category, stage, videoLink: link });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-foreground/40 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div className="my-auto w-full max-w-md rounded-lg border bg-card p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <h2 className="font-display text-xl font-bold">Edit pitch</h2>
          <button onClick={onClose} aria-label="Close" className="rounded-lg border p-2 hover:bg-accent">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-4 space-y-3">
          <input
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setError("");
            }}
            maxLength={80}
            aria-label="Pitch title"
            className={`h-10 ${fieldClass}`}
          />
          <textarea
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              setError("");
            }}
            maxLength={600}
            rows={4}
            aria-label="Pitch description"
            className={`px-3 py-2.5 ${fieldClass}`}
          />
          <div className="grid grid-cols-2 gap-3">
            <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category" className={`h-10 ${fieldClass}`}>
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <select value={stage} onChange={(e) => setStage(e.target.value)} aria-label="Stage" className={`h-10 ${fieldClass}`}>
              {STAGES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
          <input
            value={videoLink}
            onChange={(e) => {
              setVideoLink(e.target.value);
              setError("");
            }}
            placeholder="Video link (optional)"
            aria-label="Video link"
            className={`h-10 ${fieldClass}`}
          />
          <p className="text-xs text-muted-foreground">
            To change an uploaded video, document or image, delete the pitch and publish it again.
          </p>
          {error && <p className="text-xs font-medium text-destructive">{error}</p>}
        </div>
        <div className="mt-5 flex gap-2">
          <button
            onClick={submit}
            className="flex-1 rounded-lg bg-primary py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
          >
            Save changes
          </button>
          <button onClick={onClose} className="rounded-lg border px-4 py-2.5 text-sm font-semibold hover:bg-accent">
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}