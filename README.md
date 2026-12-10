# 🚀 STARTIFY

**STARTIFY** is an AI-powered startup-building and founder development platform built with **React, TanStack Start, TypeScript, Vite, and Tailwind CSS**.

The platform helps students, aspiring entrepreneurs, and early-stage founders turn an initial idea into a startup through idea generation, validation, pitching, team building, mentorship, and progress tracking.

## 🌟 Features

### 👤 Founder Features

- Founder dashboard with startup activity and progress overview.
- Create and publish startup profiles.
- Explore startup ideas and discover projects.
- Save, search, and filter startup listings.
- View startup details and request to join teams.
- Manage founder profiles and startup information.
- Notifications and mentor-session reminders.

### 🤖 AI-Powered Startup Tools

- **AI Startup Idea Generator:** Generates startup ideas based on category, audience, region, and budget.
- **Startup Idea Validator:** Evaluates problem clarity, market size, differentiation, feasibility, and monetisation.
- **AI Competitor Analysis:** Identifies potential competitors, strengths, risks, and market considerations.
- **AI Pitch Builder:** Helps founders prepare a structured 10-slide startup pitch deck.
- **Pitch Script Assistance:** Helps turn a pitch into a concise presentation script.
- **Launchpad AI Assistant:** Answers questions about startup planning, pitching, validation, and team building.
- **AI Mentor:** Provides practical startup guidance using saved startup information as context.

### 🧑‍🤝‍🧑 Community & Networking

- **Co-Founder Matching:** Explore potential co-founders by skills, roles, interests, location, and commitment.
- **Mentor Directory:** Discover mentors and their areas of expertise.
- **Mentor Session Booking:** Choose a mentor, time, and discussion topic.
- **Discover Startups:** Browse startup profiles and request to join teams.
- **StartupTV:** Publish and explore startup pitches, including video links and uploaded video files.
- **Community Feedback:** Like, rate, and comment on startup pitches.

### 🎮 Gamified Progress Tracking

- Startup journey milestones from idea to scaling.
- Progress tracking across startup stages.
- Experience points (XP) and founder levels.
- Daily activity streaks.
- Achievement badges.
- Automatic milestone updates based on activity in other STARTIFY tools.
- Suggested next steps for founders.

## 🧰 Tech Stack

### Frontend

- React 19
- TypeScript
- TanStack Start
- TanStack Router
- Vite
- Tailwind CSS 4
- TanStack React Query
- Radix UI
- Lucide React
- Sonner
- Recharts

### Server / API

- TanStack Start server routes
- Server-side AI chat endpoint
- Streaming AI responses
- Environment-based API configuration
- Nitro runtime

### AI / LLM Providers

- **Groq:** OpenAI-compatible chat completions API.
- **xAI:** Grok models through the xAI API.
- **OpenRouter:** Access to models through the OpenRouter API.
- Configurable provider priority and automatic fallback.

**Default Models:**

- Groq: Llama 3.3 70B Versatile
- xAI: Grok 4 Fast
- OpenRouter: Google Gemini 2.5 Flash

### Browser Storage

- localStorage for user profiles, startup information, saved tools, mentor sessions, and progress.
- IndexedDB for locally stored pitch video files.

### Developer Tools

- npm
- ESLint
- Prettier
- TypeScript
- Git and GitHub

## 🔐 Account & Data Storage

- The current profile flow stores user details in browser localStorage.
- Startup profiles, saved ideas, validation reports, mentor sessions, progress, and pitch information are also stored locally.
- Pitch video files can be stored in IndexedDB.
- Data saved in browser storage is device- and browser-specific; it is not automatically shared between users or devices.

**Note:** Supabase configuration files may be present in the repository, but Supabase Auth and PostgreSQL are not currently wired into the active application features.

## 🤖 AI Provider Configuration

STARTIFY sends AI requests through its server-side `/api/chat` route.

**Supported environment variables:**

- `GROQ_API_KEY`
- `XAI_API_KEY`
- `OPENROUTER_API_KEY`

At least one provider key is required for AI functionality.

If multiple keys are configured, STARTIFY tries providers in the order specified by `AI_PROVIDER_ORDER`. The default order is Groq, xAI, and OpenRouter. Providers without a configured key are skipped.

**Gemini Note:** The current implementation accesses Gemini 2.5 Flash through OpenRouter by default. A separate `GEMINI_API_KEY` is not used by the current code.

## ⚙️ Environment Variables

Create a `.env` file in the project root:

```env
# AI Provider API Keys
GROQ_API_KEY=your_groq_api_key
XAI_API_KEY=your_xai_api_key
OPENROUTER_API_KEY=your_openrouter_api_key

# Optional: AI provider priority
AI_PROVIDER_ORDER=groq,xai,openrouter

# Optional: Model configuration
GROQ_MODEL=llama-3.3-70b-versatile
XAI_MODEL=grok-4-fast
OPENROUTER_MODEL=google/gemini-2.5-flash
```

- Configure only the provider keys you intend to use.
- Multiple configured providers allow fallback if an earlier provider fails.
- Keep API keys private.
- Never upload your real `.env` file to GitHub.

## ▶️ Run Locally

### 1️⃣ Clone the Repository

```bash
git clone https://github.com/krunalborad/STARTIFY.git
cd STARTIFY
```

### 2️⃣ Install Dependencies

```bash
npm install
```

### 3️⃣ Configure Environment Variables

Create a `.env` file in the root directory and add at least one AI provider API key.

### 4️⃣ Start the Development Server

```bash
npm run dev
```

### 5️⃣ Create a Production Build

```bash
npm run build
```

**Preview the production build:**

```bash
npm run preview
```

## 🧠 What This Project Demonstrates

- Modern application development with React and TanStack Start.
- Type-safe development using TypeScript.
- File-based routing with TanStack Router.
- Server-side API routes for AI integrations.
- Streaming responses from LLM APIs.
- Multi-provider AI integration and fallback handling.
- AI-assisted idea generation, validation, and pitch preparation.
- Browser-based persistence using localStorage and IndexedDB.
- Interactive dashboards and gamified progress tracking.
- Community discovery, networking, and feedback workflows.
- Responsive UI development using Tailwind CSS and Radix UI.

## 🎯 Target Users

- Students interested in entrepreneurship.
- First-time founders and aspiring entrepreneurs.
- Developers and designers looking for co-founders.
- Early-stage startup teams.
- Side-project builders.
- People validating a business idea.
- Founders preparing pitches and looking for mentorship.

## 🚧 Future Improvements

- Supabase Auth integration for production-ready user accounts.
- PostgreSQL integration for persistent cloud storage.
- Shared startup profiles and real-time community interactions.
- Production mentor onboarding and verified mentor profiles.
- Cloud storage for pitch videos and uploaded files.
- More AI providers and configurable model selection.
- Improved analytics for startup progress.
- AI endpoint rate limiting and usage controls.

## 💡 Conclusion

**STARTIFY** is an AI-powered platform designed to guide people through the early stages of building a startup.

It combines idea generation, structured validation, pitch preparation, co-founder discovery, mentorship, and progress tracking in one application.

Built with **React, TanStack Start, TypeScript, Vite, and Tailwind CSS**, STARTIFY demonstrates modern application development and server-side integration with multiple AI providers.

## 🔗 Project Links

- **GitHub Repository:** https://github.com/krunalborad/STARTIFY
- **Live Demo:** Add your deployed STARTIFY URL here when available.
