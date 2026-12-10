import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Users,
  MapPin,
  Search,
  MessageSquare,
  UserPlus,
  Sparkles,
  Loader2,
  Heart,
  Check,
  X,
  Trash2,
  Pencil,
  Target,
} from "lucide-react";
import { toast } from "sonner";
import { SiteHeader, SiteFooter } from "@/components/site-chrome";

export const Route = createFileRoute("/co-founders")({
  validateSearch: (search: Record<string, unknown>): { role?: string; q?: string } => {
    const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);
    return { role: str(search["role"]), q: str(search["q"]) };
  },
  head: () => ({
    meta: [
      { title: "Find a Co-Founder — STARTIFY" },
      { name: "description", content: "Match with ambitious builders, designers and marketers looking for a co-founder to start something real." },
      { property: "og:title", content: "Find a Co-Founder — STARTIFY" },
      { property: "og:description", content: "Match with ambitious builders, designers and marketers ready to co-found your startup." },
    ],
  }),
  component: CoFoundersPage,
});

/* ---------------- Data ---------------- */

const INTERESTS = [
  "AI & Machine Learning",
  "Sustainability",
  "FinTech",
  "HealthTech",
  "EdTech",
  "E-commerce",
  "Creator Economy",
  "Robotics",
  "Cybersecurity",
  "AR/VR",
  "Social Impact",
  "Food Tech",
  "Travel Tech",
  "Gaming",
];

const ROLE_TYPES = ["Any role", "Developer", "Designer", "Marketing", "Business", "Data & AI"] as const;
type RoleFilter = (typeof ROLE_TYPES)[number];
type RoleType = Exclude<RoleFilter, "Any role">;
const MY_ROLES = ROLE_TYPES.filter((r): r is RoleType => r !== "Any role");

type Commitment = "Full-time" | "Part-time";

type Person = {
  id: string;
  name: string;
  title: string;
  roleType: RoleType;
  location: string;
  commitment: Commitment;
  bio: string;
  skills: string[];
  interests: string[];
  looking: RoleFilter;
};

/** Sample profiles. Real members will appear here once profiles are stored in a shared database. */
const PEOPLE: Person[] = [
  { id: "ananya", name: "Ananya Rao", title: "ML Engineer", roleType: "Data & AI", location: "Bengaluru, IN", commitment: "Part-time", bio: "Ships models fast and loves 0-to-1 products. Looking for a founder with a clear learner problem.", skills: ["Python", "LLMs", "Recommendation Systems"], interests: ["AI & Machine Learning", "EdTech", "HealthTech"], looking: "Business" },
  { id: "nikhil", name: "Nikhil Verma", title: "Full-stack Developer", roleType: "Developer", location: "Pune, IN", commitment: "Full-time", bio: "Builds MVPs in weeks and has startup experience. Wants a co-founder who can own sales and customers.", skills: ["React", "Node.js", "Cloud"], interests: ["EdTech", "AI & Machine Learning", "Cybersecurity"], looking: "Marketing" },
  { id: "priya", name: "Priya Nair", title: "Healthcare Product Manager", roleType: "Business", location: "Mumbai, IN", commitment: "Part-time", bio: "Shipped two health apps and has a hospital network. Strong at customer discovery and user interviews.", skills: ["Product Strategy", "Clinical Workflows", "User Interviews"], interests: ["HealthTech", "Social Impact", "AI & Machine Learning"], looking: "Developer" },
  { id: "aisha", name: "Aisha Khan", title: "Growth Marketer", roleType: "Marketing", location: "Hyderabad, IN", commitment: "Part-time", bio: "Grew a 50k member creator community on a tiny budget. I handle distribution, you handle product.", skills: ["Community Building", "Instagram Growth", "Influencer Outreach"], interests: ["Creator Economy", "EdTech", "Food Tech"], looking: "Developer" },
  { id: "rahul", name: "Rahul Shah", title: "ML Engineer", roleType: "Data & AI", location: "Atlanta, US", commitment: "Full-time", bio: "Building recommendation systems. Interested in AI tools for learners.", skills: ["Python", "PyTorch", "LLMs"], interests: ["AI & Machine Learning", "EdTech", "Gaming"], looking: "Designer" },
  { id: "tomas", name: "Tomas Novak", title: "Product Designer", roleType: "Designer", location: "Providence, US", commitment: "Full-time", bio: "Design systems and prototyping. Shipped 3 community apps and wants a technical partner.", skills: ["Figma", "UX Research", "Branding"], interests: ["Social Impact", "Creator Economy", "EdTech"], looking: "Developer" },
  { id: "marco", name: "Marco Silva", title: "Product Designer", roleType: "Designer", location: "Lisbon, PT", commitment: "Part-time", bio: "Consumer app portfolio and a strong research habit. Available part-time.", skills: ["UX Research", "Design Systems", "Prototyping"], interests: ["Creator Economy", "Gaming", "AR/VR"], looking: "Developer" },
  { id: "sara", name: "Sara Haddad", title: "Fintech Operator", roleType: "Business", location: "Dubai, AE", commitment: "Full-time", bio: "Scaled a payments startup. Knows regulation and has an investor network.", skills: ["Payments", "Compliance", "Partnerships"], interests: ["FinTech", "E-commerce"], looking: "Developer" },
  { id: "leo", name: "Leo Martins", title: "Mobile Developer", roleType: "Developer", location: "São Paulo, BR", commitment: "Full-time", bio: "Cross-platform expert and fast prototyper with fintech experience.", skills: ["React Native", "Firebase", "Payments APIs"], interests: ["FinTech", "E-commerce", "Travel Tech"], looking: "Business" },
  { id: "david", name: "David Kim", title: "Marketing Director", roleType: "Marketing", location: "Los Angeles, US", commitment: "Part-time", bio: "Growth marketing and B2C experience with a passion for sustainability.", skills: ["Digital Marketing", "SEO", "Content Strategy"], interests: ["Sustainability", "E-commerce", "Creator Economy"], looking: "Developer" },
  { id: "chloe", name: "Chloe Bennett", title: "Business & Ops", roleType: "Business", location: "Philadelphia, US", commitment: "Full-time", bio: "Finance background, ran two early ventures. Loves unit economics and fundraising.", skills: ["Fundraising", "Ops", "Finance"], interests: ["FinTech", "Sustainability", "Social Impact"], looking: "Developer" },
  { id: "daniel", name: "Daniel Osei", title: "iOS Developer", roleType: "Developer", location: "Austin, US", commitment: "Full-time", bio: "Swift developer with two App Store launches. Wants to build a consumer mobile startup.", skills: ["Swift", "SwiftUI", "Firebase"], interests: ["Gaming", "Travel Tech", "AR/VR"], looking: "Marketing" },
];

type MyProfile = {
  name: string;
  role: RoleType;
  skills: string;
  interests: string[];
  looking: RoleFilter;
  commitment: Commitment | "";
  location: string;
  bio: string;
};

type Outreach = {
  id: string;
  personId: string;
  name: string;
  kind: "invite" | "message";
  text: string;
  at: number;
};

type StartupProfile = { description: string; industry: string; audience: string };
const EMPTY_STARTUP: StartupProfile = { description: "", industry: "", audience: "" };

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

const toggleIn = (list: string[], v: string) =>
  list.includes(v) ? list.filter((x) => x !== v) : [...list, v];

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("") || "?";

const COUNTRY_NAMES: Record<string, string[]> = {
  in: ["india"],
  us: ["usa", "united states", "america"],
  pt: ["portugal"],
  ae: ["uae", "emirates", "dubai"],
  br: ["brazil"],
};

function sameRegion(personLocation: string, mine: string) {
  const m = mine.trim().toLowerCase();
  if (!m) return false;
  const parts = personLocation.split(",").map((p) => p.trim().toLowerCase());
  const city = parts[0] ?? "";
  const cc = parts[parts.length - 1] ?? "";
  if (city && m.includes(city)) return true;
  if (cc && new RegExp(`\\b${cc}\\b`).test(m)) return true;
  return (COUNTRY_NAMES[cc] ?? []).some((n) => m.includes(n));
}

type Me = {
  interests: string[];
  looking: RoleFilter;
  role: RoleType | null;
  commitment: Commitment | "";
  location: string;
};

type Scored = Person & { score: number | null; reasons: string[] };

function scorePerson(p: Person, me: Me): Scored {
  const reasons: string[] = [];
  let pts = 0;

  const overlap = p.interests.filter((i) => me.interests.includes(i));
  if (overlap.length > 0) {
    pts += Math.min(overlap.length, 3) * 10;
    reasons.push(`${overlap.length} shared interest${overlap.length === 1 ? "" : "s"}: ${overlap.join(", ")}`);
  }
  if (me.looking !== "Any role" && p.roleType === me.looking) {
    pts += 25;
    reasons.push(`Has the ${me.looking} skills you are looking for`);
  }
  if (me.role && (p.looking === me.role || p.looking === "Any role")) {
    pts += 10;
    reasons.push(`Is looking for a ${me.role} partner like you`);
  }
  if (me.commitment && p.commitment === me.commitment) {
    pts += 8;
    reasons.push(`Same commitment (${p.commitment})`);
  }
  if (sameRegion(p.location, me.location)) {
    pts += 7;
    reasons.push("Based in your area");
  }

  const hasSignals =
    me.interests.length > 0 || me.looking !== "Any role" || !!me.role || !!me.commitment || !!me.location.trim();
  return { ...p, score: hasSignals ? Math.min(98, 25 + pts) : null, reasons };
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

const fieldClass =
  "w-full rounded-lg border bg-background px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring";

/* ---------------- Page ---------------- */

function CoFoundersPage() {
  const search = Route.useSearch();

  const [profile, setProfile] = useStored<MyProfile | null>("sl_cofounder_profile", null);
  const [startup] = useStored<StartupProfile>("sl_startup_profile", EMPTY_STARTUP);
  const [outbox, setOutbox] = useStored<Outreach[]>("sl_cf_outbox", []);
  const [savedIds, setSavedIds] = useStored<string[]>("sl_cf_saved", []);

  const [selected, setSelected] = useState<string[]>([]);
  const [roleFilter, setRoleFilter] = useState<RoleFilter>(
    (ROLE_TYPES as readonly string[]).includes(search.role ?? "") ? (search.role as RoleFilter) : "Any role",
  );
  const [query, setQuery] = useState(search.q ?? "");
  const [savedOnly, setSavedOnly] = useState(false);
  const [composing, setComposing] = useState<{ person: Person; kind: "invite" | "message" } | null>(null);
  const [editingProfile, setEditingProfile] = useState(false);

  const me: Me = {
    interests: selected.length ? selected : (profile?.interests ?? []),
    looking: roleFilter !== "Any role" ? roleFilter : (profile?.looking ?? "Any role"),
    role: profile?.role ?? null,
    commitment: profile?.commitment ?? "",
    location: profile?.location ?? "",
  };

  const results = useMemo<Scored[]>(() => {
    const q = query.trim().toLowerCase();
    const list = PEOPLE.map((p) => scorePerson(p, me))
      .filter((p) => selected.length === 0 || p.interests.some((i) => selected.includes(i)))
      .filter((p) => roleFilter === "Any role" || p.roleType === roleFilter)
      .filter(
        (p) =>
          !q ||
          p.name.toLowerCase().includes(q) ||
          p.title.toLowerCase().includes(q) ||
          p.bio.toLowerCase().includes(q) ||
          p.location.toLowerCase().includes(q) ||
          p.skills.some((s) => s.toLowerCase().includes(q)),
      )
      .filter((p) => !savedOnly || savedIds.includes(p.id));
    return list.sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || a.name.localeCompare(b.name));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, roleFilter, query, savedOnly, savedIds, profile]);

  const inviteFor = (id: string) => outbox.find((o) => o.personId === id && o.kind === "invite");

  const send = (person: Person, kind: "invite" | "message", text: string) => {
    setOutbox((list) => [
      { id: `o-${Date.now()}`, personId: person.id, name: person.name, kind, text, at: Date.now() },
      ...list,
    ]);
    toast.success(kind === "invite" ? `Invite sent to ${person.name}` : `Message sent to ${person.name}`);
    setComposing(null);
  };

  const withdraw = (o: Outreach) => {
    setOutbox((list) => list.filter((x) => x.id !== o.id));
    toast.success(o.kind === "invite" ? "Invite withdrawn" : "Message removed");
  };

  const toggleSaved = (p: Person) => {
    const was = savedIds.includes(p.id);
    setSavedIds((l) => toggleIn(l, p.id));
    toast.success(was ? "Removed from saved" : `Saved ${p.name}`);
  };

  const clearFilters = () => {
    setSelected([]);
    setRoleFilter("Any role");
    setQuery("");
    setSavedOnly(false);
  };

  const scoresShown = results.some((r) => r.score !== null);

  return (
    <div className="bg-mesh min-h-screen font-sans text-foreground">
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <Link to="/dashboard" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-primary">
          <ArrowLeft className="h-4 w-4" /> Back
        </Link>
        <div className="mt-6 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border bg-card px-3 py-1 text-xs font-semibold text-primary">
            <Users className="h-3.5 w-3.5" /> Co-Founder Matching
          </span>
          <h1 className="font-display mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">
            Find Your <span className="text-gradient">Co-Founder</span>
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-muted-foreground">
            Match with builders, designers and marketers whose skills and interests fit what you are building
          </p>
        </div>

        {/* My profile */}
        <section className="mt-8 rounded-lg border bg-card p-5 shadow-sm">
          {profile ? (
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
                  {initialsOf(profile.name)}
                </span>
                <div>
                  <h2 className="font-display font-bold">
                    {profile.name} <span className="text-xs font-medium text-muted-foreground">(your profile)</span>
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    {profile.role} • looking for {profile.looking === "Any role" ? "any role" : `a ${profile.looking} partner`}
                    {profile.location ? ` • ${profile.location}` : ""}
                  </p>
                  {profile.interests.length > 0 && (
                    <p className="mt-1 text-xs text-muted-foreground">Interests: {profile.interests.join(", ")}</p>
                  )}
                </div>
              </div>
              <button
                onClick={() => setEditingProfile(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold hover:bg-accent"
              >
                <Pencil className="h-4 w-4" /> Edit profile
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display font-bold">Create your co-founder profile</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Tell us your role, skills and what you need. Match scores below are calculated from it.
                </p>
              </div>
              <button
                onClick={() => setEditingProfile(true)}
                className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
              >
                Create my profile
              </button>
            </div>
          )}
          <p className="mt-4 border-t pt-3 text-xs text-muted-foreground">
            The people below are sample profiles. Your profile and messages are saved on this device for now, so other
            members cannot see them until Startify has a shared database.
          </p>
        </section>

        {/* Filters */}
        <section className="mt-6 rounded-lg border bg-card p-5 shadow-sm">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <Target className="h-4 w-4 text-primary" /> Interests
            <span className="text-xs font-normal text-muted-foreground">(optional, narrows the list)</span>
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {INTERESTS.map((i) => (
              <button
                key={i}
                onClick={() => setSelected((s) => toggleIn(s, i))}
                aria-pressed={selected.includes(i)}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  selected.includes(i) ? "border-primary bg-primary text-primary-foreground" : "hover:bg-accent"
                }`}
              >
                {i}
              </button>
            ))}
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-[1fr_14rem_auto]">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search people"
                placeholder="Search by name, skill, city or interest"
                className={`h-10 pl-9 ${fieldClass}`}
              />
            </div>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as RoleFilter)}
              aria-label="Who do you need?"
              className={`h-10 ${fieldClass}`}
            >
              {ROLE_TYPES.map((r) => (
                <option key={r} value={r}>
                  {r === "Any role" ? "Who do you need? Any" : r}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <button
                onClick={() => setSavedOnly((v) => !v)}
                aria-pressed={savedOnly}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold hover:bg-accent ${savedOnly ? "border-primary text-primary" : ""}`}
              >
                <Heart className={`h-4 w-4 ${savedOnly ? "fill-current" : ""}`} /> Saved ({savedIds.length})
              </button>
              <button onClick={clearFilters} className="rounded-lg border px-3 py-2 text-sm font-semibold hover:bg-accent">
                Reset
              </button>
            </div>
          </div>
        </section>

        <p className="mt-6 text-sm text-muted-foreground" aria-live="polite">
          <span className="font-bold text-foreground">{results.length}</span>{" "}
          {results.length === 1 ? "person" : "people"} found
          {!scoresShown && results.length > 0 && " • Pick interests or create a profile to see match scores"}
        </p>

        {/* Results */}
        <div className="mt-4 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {results.map((p) => {
            const invited = inviteFor(p.id);
            return (
              <article key={p.id} className="flex flex-col rounded-lg border bg-card p-6 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
                      {initialsOf(p.name)}
                    </span>
                    <div>
                      <h2 className="font-display font-bold">{p.name}</h2>
                      <p className="text-xs text-muted-foreground">{p.title}</p>
                    </div>
                  </div>
                  {p.score !== null && (
                    <span className="rounded-full bg-accent px-2.5 py-1 text-xs font-semibold text-primary">
                      {p.score}% match
                    </span>
                  )}
                </div>
                <p className="mt-3 inline-flex items-center gap-1 text-xs text-muted-foreground">
                  <MapPin className="h-3 w-3" /> {p.location} • {p.commitment}
                </p>
                <p className="mt-3 flex-1 text-sm text-muted-foreground">{p.bio}</p>

                {p.reasons.length > 0 && (
                  <div className="mt-3">
                    <p className="text-xs font-semibold">Why this match</p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-muted-foreground">
                      {p.reasons.map((r) => (
                        <li key={r}>{r}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="mt-3 flex flex-wrap gap-2">
                  {p.skills.map((s) => (
                    <span key={s} className="rounded-full bg-accent px-2.5 py-1 text-xs font-medium text-accent-foreground">
                      {s}
                    </span>
                  ))}
                </div>
                <p className="mt-3 text-xs text-muted-foreground">
                  Looking for:{" "}
                  <span className="font-semibold text-foreground">
                    {p.looking === "Any role" ? "Any role" : p.looking}
                  </span>
                </p>
                <p className="mt-1 text-[11px] uppercase tracking-wide text-muted-foreground">Sample profile</p>

                <div className="mt-4 flex gap-2">
                  {invited ? (
                    <button
                      onClick={() => withdraw(invited)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border bg-accent py-2 text-sm font-semibold"
                      title="Click to withdraw the invite"
                    >
                      <Check className="h-4 w-4" /> Invited
                    </button>
                  ) : (
                    <button
                      onClick={() => setComposing({ person: p, kind: "invite" })}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-primary py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
                    >
                      <UserPlus className="h-4 w-4" /> Invite
                    </button>
                  )}
                  <button
                    onClick={() => setComposing({ person: p, kind: "message" })}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold hover:bg-accent"
                  >
                    <MessageSquare className="h-4 w-4" /> Message
                  </button>
                  <button
                    onClick={() => toggleSaved(p)}
                    aria-label={savedIds.includes(p.id) ? `Unsave ${p.name}` : `Save ${p.name}`}
                    aria-pressed={savedIds.includes(p.id)}
                    className="inline-flex items-center justify-center rounded-lg border px-3 py-2 hover:bg-accent"
                  >
                    <Heart className={`h-4 w-4 ${savedIds.includes(p.id) ? "fill-primary text-primary" : ""}`} />
                  </button>
                </div>
              </article>
            );
          })}
          {results.length === 0 && (
            <div className="col-span-full rounded-lg border border-dashed bg-card p-12 text-center">
              <p className="text-sm text-muted-foreground">
                {savedOnly ? "You have not saved anyone yet." : "No matches for these filters yet."}
              </p>
              <button onClick={clearFilters} className="mt-4 rounded-lg border px-4 py-2 text-sm font-semibold hover:bg-accent">
                Clear filters
              </button>
            </div>
          )}
        </div>

        {/* Outreach */}
        <section className="mt-10 rounded-lg border bg-card p-6 shadow-sm">
          <h2 className="font-display text-lg font-bold">My outreach ({outbox.length})</h2>
          {outbox.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">
              Invites and messages you send are listed here, so you can keep track and withdraw them.
            </p>
          ) : (
            <ul className="mt-4 divide-y">
              {outbox.map((o) => (
                <li key={o.id} className="flex items-start gap-3 py-3">
                  <span className="mt-0.5 rounded bg-accent px-2 py-0.5 text-[10px] font-semibold uppercase">
                    {o.kind}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">
                      {o.name}{" "}
                      <span className="text-xs font-normal text-muted-foreground">
                        • {new Date(o.at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} • Sent
                      </span>
                    </p>
                    <p className="mt-0.5 whitespace-pre-line text-sm text-muted-foreground">{o.text}</p>
                  </div>
                  <button
                    onClick={() => withdraw(o)}
                    aria-label={`Withdraw ${o.kind} to ${o.name}`}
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

      {composing && (
        <ComposeModal
          person={composing.person}
          kind={composing.kind}
          profile={profile}
          startup={startup}
          shared={scorePerson(composing.person, me).reasons}
          onSend={(text) => send(composing.person, composing.kind, text)}
          onClose={() => setComposing(null)}
        />
      )}

      {editingProfile && (
        <ProfileModal
          initial={profile}
          onSave={(p) => {
            setProfile(p);
            setEditingProfile(false);
            toast.success("Profile saved. Your match scores are updated.");
          }}
          onClose={() => setEditingProfile(false)}
        />
      )}

      <SiteFooter />
    </div>
  );
}

/* ---------------- Compose message / invite ---------------- */

function ComposeModal({
  person,
  kind,
  profile,
  startup,
  shared,
  onSend,
  onClose,
}: {
  person: Person;
  kind: "invite" | "message";
  profile: MyProfile | null;
  startup: StartupProfile;
  shared: string[];
  onSend: (text: string) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState("");
  const [drafting, setDrafting] = useState(false);
  const [error, setError] = useState("");

  const draft = async () => {
    setDrafting(true);
    try {
      const out = await askAI(
        "You write short, warm, specific first messages from one founder to a potential co-founder. 50 to 90 words. Plain text, no subject line. " +
          "Do not invent facts about the sender. If the sender name is unknown, end with [Your name].",
        `Message type: ${kind === "invite" ? "an invitation to explore co-founding together" : "a first message to start a conversation"}.
Recipient: ${person.name}, ${person.title}, ${person.location}. Skills: ${person.skills.join(", ")}. Interests: ${person.interests.join(", ")}.
What we have in common: ${shared.join("; ") || "not much yet"}.
Sender: ${profile ? `${profile.name}, ${profile.role}, skills: ${profile.skills || "not given"}` : "a founder starting out"}.
${startup.description.trim() ? `What the sender is building: ${startup.description.trim()}` : ""}`,
      );
      setText(out.trim());
      setError("");
    } catch (err) {
      toast.error(err instanceof Error && err.message ? err.message.slice(0, 120) : "Could not draft a message");
    } finally {
      setDrafting(false);
    }
  };

  const submit = () => {
    if (text.trim().length < 10) {
      setError("Write a short note (at least 10 characters).");
      return;
    }
    onSend(text.trim());
  };

  return (
    <Modal onClose={onClose}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold">
            {kind === "invite" ? "Invite" : "Message"} {person.name}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {person.title} • {person.location}
          </p>
        </div>
        <button onClick={onClose} aria-label="Close" className="rounded-lg border p-2 hover:bg-accent">
          <X className="h-4 w-4" />
        </button>
      </div>

      <textarea
        rows={6}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setError("");
        }}
        placeholder={`Hi ${person.name.split(" ")[0]}, I'm building…`}
        aria-label="Your message"
        className={`mt-4 p-3 ${fieldClass}`}
      />
      {error && <p className="mt-1 text-xs font-medium text-destructive">{error}</p>}

      <button
        onClick={draft}
        disabled={drafting}
        className="mt-3 inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold hover:bg-accent disabled:opacity-70"
      >
        {drafting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
        {text.trim() ? "Redraft with AI" : "Draft with AI"}
      </button>

      <div className="mt-5 flex gap-2">
        <button
          onClick={submit}
          className="flex-1 rounded-lg bg-primary py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          {kind === "invite" ? "Send invite" : "Send message"}
        </button>
        <button onClick={onClose} className="rounded-lg border px-4 py-2.5 text-sm font-semibold hover:bg-accent">
          Cancel
        </button>
      </div>
    </Modal>
  );
}

/* ---------------- Profile form ---------------- */

function ProfileModal({
  initial,
  onSave,
  onClose,
}: {
  initial: MyProfile | null;
  onSave: (p: MyProfile) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [role, setRole] = useState<RoleType>(initial?.role ?? "Developer");
  const [skills, setSkills] = useState(initial?.skills ?? "");
  const [interests, setInterests] = useState<string[]>(initial?.interests ?? []);
  const [looking, setLooking] = useState<RoleFilter>(initial?.looking ?? "Any role");
  const [commitment, setCommitment] = useState<Commitment | "">(initial?.commitment ?? "");
  const [location, setLocation] = useState(initial?.location ?? "");
  const [bio, setBio] = useState(initial?.bio ?? "");
  const [error, setError] = useState("");

  const submit = () => {
    if (name.trim().length < 2) {
      setError("Add your name.");
      return;
    }
    onSave({
      name: name.trim(),
      role,
      skills: skills.trim(),
      interests,
      looking,
      commitment,
      location: location.trim(),
      bio: bio.trim(),
    });
  };

  return (
    <Modal onClose={onClose}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold">{initial ? "Edit your profile" : "Create your profile"}</h2>
          <p className="mt-1 text-xs text-muted-foreground">Match scores are calculated from this.</p>
        </div>
        <button onClick={onClose} aria-label="Close" className="rounded-lg border p-2 hover:bg-accent">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-5 space-y-4">
        <label className="block text-xs font-medium text-muted-foreground">
          Your name
          <input
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError("");
            }}
            maxLength={40}
            className={`mt-1 h-10 ${fieldClass}`}
          />
          {error && <span className="mt-1 block text-xs text-destructive">{error}</span>}
        </label>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-medium text-muted-foreground">
            You are a
            <select value={role} onChange={(e) => setRole(e.target.value as RoleType)} className={`mt-1 h-10 ${fieldClass}`}>
              {MY_ROLES.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </label>
          <label className="text-xs font-medium text-muted-foreground">
            You are looking for
            <select value={looking} onChange={(e) => setLooking(e.target.value as RoleFilter)} className={`mt-1 h-10 ${fieldClass}`}>
              {ROLE_TYPES.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </label>
        </div>

        <label className="block text-xs font-medium text-muted-foreground">
          Your skills (separate with commas)
          <input
            value={skills}
            onChange={(e) => setSkills(e.target.value)}
            placeholder="e.g. React, Figma, sales"
            className={`mt-1 h-10 ${fieldClass}`}
          />
        </label>

        <div>
          <p className="text-xs font-medium text-muted-foreground">Interests</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {INTERESTS.map((i) => (
              <button
                key={i}
                type="button"
                aria-pressed={interests.includes(i)}
                onClick={() => setInterests((l) => toggleIn(l, i))}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                  interests.includes(i) ? "border-primary bg-primary text-primary-foreground" : "hover:bg-accent"
                }`}
              >
                {i}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-medium text-muted-foreground">
            Commitment
            <select
              value={commitment}
              onChange={(e) => setCommitment(e.target.value as Commitment | "")}
              className={`mt-1 h-10 ${fieldClass}`}
            >
              <option value="">Not sure yet</option>
              <option>Full-time</option>
              <option>Part-time</option>
            </select>
          </label>
          <label className="text-xs font-medium text-muted-foreground">
            City or country
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. Mumbai, India"
              className={`mt-1 h-10 ${fieldClass}`}
            />
          </label>
        </div>

        <label className="block text-xs font-medium text-muted-foreground">
          Short bio (optional)
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            maxLength={240}
            className={`mt-1 p-3 ${fieldClass}`}
          />
        </label>
      </div>

      <div className="mt-6 flex gap-2">
        <button
          onClick={submit}
          className="flex-1 rounded-lg bg-primary py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          Save profile
        </button>
        <button onClick={onClose} className="rounded-lg border px-5 py-2.5 text-sm font-semibold hover:bg-accent">
          Cancel
        </button>
      </div>
    </Modal>
  );
}