import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader, SiteFooter, useStoredUser } from "@/components/site-chrome";
import {
  ArrowRight,
  Lightbulb,
  Brain,
  FileText,
  Users,
  GraduationCap,
  Compass,
  Tv,
  Trophy,
  Rocket,
  CheckCircle2,
} from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "STARTIFY — From startup idea to launch" },
      { name: "description", content: "Startify is an AI-powered platform for anyone starting a startup, whatever your age or background. Generate and validate your idea, build your pitch, find co-founders and mentors, and share your startup." },
      { property: "og:title", content: "STARTIFY — From startup idea to launch" },
      { property: "og:description", content: "Generate and validate your idea, build your pitch, find a team and mentors, and launch." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

/* ---------------- Links ---------------- */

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

/* ---------------- Content ---------------- */

const STEPS: {
  icon: React.ElementType;
  title: string;
  desc: string;
  links: { dest: Dest; label: string }[];
}[] = [
  {
    icon: Lightbulb,
    title: "Shape your idea",
    desc: "Generate ideas with AI, then get an honest score for the market, competitors and risks.",
    links: [
      { dest: "ideas", label: "Idea Generator" },
      { dest: "validate", label: "Validate" },
    ],
  },
  {
    icon: FileText,
    title: "Build your pitch",
    desc: "Write the 10 slides investors expect, with AI help, and turn them into a 60-second script.",
    links: [{ dest: "pitch", label: "Pitch Builder" }],
  },
  {
    icon: Users,
    title: "Find your people",
    desc: "Match with co-founders by skills and interests, and get guidance from an AI or human mentor.",
    links: [
      { dest: "cofounders", label: "Co-Founders" },
      { dest: "mentors", label: "Mentors" },
    ],
  },
  {
    icon: Rocket,
    title: "Launch and learn",
    desc: "Publish your startup and your pitch, collect feedback, and track your milestones.",
    links: [
      { dest: "discover", label: "Discover" },
      { dest: "tv", label: "StartupTV" },
    ],
  },
];

const FEATURES: { dest: Dest; icon: React.ElementType; title: string; desc: string }[] = [
  { dest: "ideas", icon: Lightbulb, title: "Founder Tools", desc: "An AI idea generator and a slide-by-slide pitch deck builder." },
  { dest: "validate", icon: Brain, title: "Validate", desc: "A scored analysis of your idea, with competitors and tests to run this week." },
  { dest: "cofounders", icon: Users, title: "Co-Founders", desc: "Matches based on your skills, interests and what you need." },
  { dest: "mentors", icon: GraduationCap, title: "Mentors", desc: "Ask the AI mentor anytime, or book a session with a human mentor." },
  { dest: "tv", icon: Tv, title: "StartupTV", desc: "Share your pitch video and get investor-style scores from other founders." },
  { dest: "progress", icon: Trophy, title: "Progress", desc: "30 milestones from idea to scaling, with a clear next step." },
];

const PERSONAS: { icon: React.ElementType; title: string; desc: string; dest: Dest; cta: string }[] = [
  { icon: Lightbulb, title: "Starting from zero", desc: "No idea yet? Let the AI suggest startup ideas that fit you.", dest: "ideas", cta: "Generate ideas" },
  { icon: Brain, title: "I have an idea", desc: "Test it before you spend time or money on it.", dest: "validate", cta: "Validate it" },
  { icon: Trophy, title: "Balancing it with study or a job", desc: "Clear milestones and focus sprints make small blocks of time count.", dest: "progress", cta: "Plan your milestones" },
  { icon: Compass, title: "Already building", desc: "Share your startup, find teammates and get feedback.", dest: "discover", cta: "Explore Discover" },
];

const FAQ: { q: string; a: string }[] = [
  {
    q: "Who is Startify for?",
    a: "Anyone who wants to start a startup, whatever their age or background: students, people with a job and an idea, side-project builders, and founders who are already building.",
  },
  {
    q: "Do I need an idea to start?",
    a: "No. The Idea Generator suggests startup ideas based on a category, your skills and your budget. You can validate one right away.",
  },
  {
    q: "How does the AI help?",
    a: "It suggests ideas, scores and critiques them, drafts pitch slides and scripts, and answers mentoring questions. It is guidance to help you think, not a guarantee, so always talk to real customers too.",
  },
];

const EXAMPLE_SCORES = [
  { label: "Problem clarity", value: 15 },
  { label: "Market size", value: 12 },
  { label: "Differentiation", value: 11 },
  { label: "Feasibility", value: 16 },
  { label: "Monetisation", value: 10 },
];

function SectionHeading({ eyebrow, title, desc }: { eyebrow: string; title: string; desc: string }) {
  return (
    <div className="mx-auto mb-12 max-w-2xl text-center">
      <span className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-secondary px-4 py-1.5 text-xs font-semibold text-secondary-foreground">
        {eyebrow}
      </span>
      <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{title}</h2>
      <p className="mt-3 text-muted-foreground">{desc}</p>
    </div>
  );
}

/* ---------------- Page ---------------- */

function Index() {
  const user = useStoredUser();

  return (
    <div className="bg-mesh min-h-screen font-sans text-foreground">
      <SiteHeader />

      {/* Hero */}
      <section className="border-b px-4 py-16 sm:py-24">
        <div className="mx-auto grid max-w-7xl items-center gap-14 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border bg-card px-4 py-2 text-xs font-semibold text-secondary-foreground">
              <span className="h-2 w-2 rounded-full bg-brand-green" /> AI-powered, for anyone starting a startup
            </span>
            <h1 className="font-display mt-7 text-5xl font-bold leading-[1.02] tracking-tight sm:text-7xl">
              Take your startup idea
              <br />
              <span className="italic text-primary">from first thought to launch.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">
              Startify guides you through every step: generate and validate your idea, build your pitch, find
              co-founders and mentors, and share your startup with the community.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              {user ? (
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-2 rounded-lg bg-foreground px-7 py-4 text-sm font-bold text-background transition-transform hover:-translate-y-0.5"
                >
                  Go to your dashboard <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <Link
                  to="/profile"
                  search={{ mode: "signup" }}
                  className="inline-flex items-center gap-2 rounded-lg bg-foreground px-7 py-4 text-sm font-bold text-background transition-transform hover:-translate-y-0.5"
                >
                  Get started <ArrowRight className="h-4 w-4" />
                </Link>
              )}
              <a
                href="#how"
                className="rounded-lg border bg-card px-7 py-4 text-sm font-semibold transition-colors hover:bg-accent"
              >
                See how it works
              </a>
            </div>
            <p className="mt-6 text-sm text-muted-foreground">
              For anyone starting out: students, people with a job and an idea, side-project builders and founders already building. No idea yet? That is fine.
            </p>
          </div>

          {/* Example report */}
          <div className="rounded-xl border bg-card p-6 shadow-xl sm:p-8" aria-label="Example idea report">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-primary">Example idea report</span>
              <Brain className="h-4 w-4 text-primary" />
            </div>
            <p className="font-display mt-3 text-xl font-bold">FreshRoute</p>
            <p className="text-sm text-muted-foreground">Delivery for neighbourhood grocery stores, so small shops can compete with the big apps.</p>
            <div className="mt-5 flex items-baseline gap-2">
              <span className="font-display text-4xl font-bold">
                {EXAMPLE_SCORES.reduce((a, b) => a + b.value, 0)}
              </span>
              <span className="text-muted-foreground">/ 100</span>
            </div>
            <ul className="mt-4 space-y-3">
              {EXAMPLE_SCORES.map((s) => (
                <li key={s.label}>
                  <div className="flex justify-between text-xs">
                    <span className="font-medium">{s.label}</span>
                    <span className="text-muted-foreground">{s.value}/20</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${(s.value / 20) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-5 text-xs text-muted-foreground">
              An example of what the Validate tool gives you. Your own report is based on your idea.
            </p>
          </div>
        </div>
      </section>

      {/* Where to start */}
      <section className="px-4 pt-20">
        <div className="mx-auto max-w-7xl">
          <SectionHeading
            eyebrow="Where are you starting?"
            title="Startify meets you where you are"
            desc="Whether you are exploring, testing an idea, fitting this around other work, or already building, there is a clear first step."
          />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {PERSONAS.map(({ icon: Icon, title, desc, dest, cta }) => (
              <div key={title} className="flex flex-col rounded-lg border bg-card p-6 shadow-sm">
                <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-secondary text-primary">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="font-display mt-4 font-bold">{title}</h3>
                <p className="mt-2 flex-1 text-sm text-muted-foreground">{desc}</p>
                <DestLink dest={dest} className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
                  {cta} <ArrowRight className="h-3.5 w-3.5" />
                </DestLink>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="scroll-mt-20 px-4 py-20">
        <div className="mx-auto max-w-7xl">
          <SectionHeading
            eyebrow="How it works"
            title="Four steps from idea to launch"
            desc="Each step has a tool built for it, and they all work together."
          />
          <ol className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(({ icon: Icon, title, desc, links }, i) => (
              <li key={title} className="rounded-lg border bg-card p-6 shadow-sm">
                <div className="mb-4 flex items-center justify-between">
                  <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-secondary text-primary">
                    <Icon className="h-6 w-6" />
                  </span>
                  <span className="font-display text-4xl font-bold text-secondary" aria-hidden="true">
                    {i + 1}
                  </span>
                </div>
                <h3 className="font-display font-bold">{title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{desc}</p>
                <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1">
                  {links.map((l) => (
                    <DestLink
                      key={l.dest}
                      dest={l.dest}
                      className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
                    >
                      {l.label} <ArrowRight className="h-3.5 w-3.5" />
                    </DestLink>
                  ))}
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* What's inside */}
      <section className="px-4 py-20">
        <div className="mx-auto max-w-7xl">
          <SectionHeading
            eyebrow="What's inside"
            title="Everything you need to get started"
            desc="Six tools in one place, so you always know what to do next."
          />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ dest, icon: Icon, title, desc }) => (
              <DestLink
                key={title}
                dest={dest}
                className="group flex gap-4 rounded-lg border bg-card p-5 shadow-sm transition-all hover:-translate-y-1 hover:border-primary hover:shadow-lg"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                  <Icon className="h-5 w-5" />
                </span>
                <span>
                  <span className="block font-semibold">{title}</span>
                  <span className="mt-1 block text-sm text-muted-foreground">{desc}</span>
                </span>
              </DestLink>
            ))}
          </div>
          <ul className="mx-auto mt-10 flex max-w-3xl flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
            {["Discover and share startups", "Clear next step at every stage", "Guidance from AI and human mentors"].map((t) => (
              <li key={t} className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-brand-green" /> {t}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* FAQ */}
      <section className="px-4 py-20">
        <div className="mx-auto max-w-3xl">
          <SectionHeading eyebrow="Questions" title="Good to know" desc="A few quick answers before you start." />
          <div className="space-y-3">
            {FAQ.map((f) => (
              <details key={f.q} className="group rounded-lg border bg-card p-5 shadow-sm">
                <summary className="cursor-pointer list-none font-semibold marker:content-none">
                  <span className="flex items-center justify-between gap-3">
                    {f.q}
                    <span className="text-primary transition-transform group-open:rotate-45" aria-hidden="true">
                      +
                    </span>
                  </span>
                </summary>
                <p className="mt-3 text-sm text-muted-foreground">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Final call to action */}
      <section className="px-4 pb-24 pt-8">
        <div className="mx-auto max-w-4xl rounded-xl bg-gradient-to-br from-brand-purple via-brand-pink to-brand-orange p-10 text-center text-primary-foreground shadow-2xl sm:p-14">
          <h2 className="font-display text-3xl font-bold sm:text-4xl">Ready to start building?</h2>
          <p className="mx-auto mt-4 max-w-xl text-primary-foreground/90">
            Begin with one step: get an idea, or test the one you already have.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            {user ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl bg-card px-7 py-3.5 text-sm font-bold text-primary shadow-xl transition-transform hover:scale-105"
              >
                Open your dashboard <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <Link
                to="/profile"
                search={{ mode: "signup" }}
                className="inline-flex items-center gap-2 rounded-xl bg-card px-7 py-3.5 text-sm font-bold text-primary shadow-xl transition-transform hover:scale-105"
              >
                Create your account <ArrowRight className="h-4 w-4" />
              </Link>
            )}
            <Link
              to="/discover"
              className="inline-flex items-center gap-2 rounded-xl border border-white/40 px-7 py-3.5 text-sm font-semibold hover:bg-white/10"
            >
              <Compass className="h-4 w-4" /> Explore startups
            </Link>
          </div>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}