import { createFileRoute } from "@tanstack/react-router";

type Msg = { role: "user" | "assistant"; content: string };

const DEFAULT_SYSTEM =
  "You are Launchpad, the in-app assistant for StartupLaunch — a platform for young entrepreneurs. " +
  "Answer questions about building startups, validating ideas, finding co-founders, pitching, and using the app " +
  "(pages: Dashboard, Discover, Validate, Co-Founders, Mentors, Progress, StartupTV, Create Startup, AI Tools). " +
  "Be concise, practical and encouraging. Use short paragraphs or bullets.";

const TIMEOUT_MS = 20000; // max wait for a provider to START replying

type Provider = { name: string; url: string; key: string; model: string };

// Providers are tried in the order of AI_PROVIDER_ORDER (default: groq,xai,openrouter).
// A provider with no key in the environment is skipped.
function getProviders(): Provider[] {
  const env = process.env;
  const all: Record<string, Provider | null> = {
    groq: env["GROQ_API_KEY"]
      ? {
          name: "groq",
          url: "https://api.groq.com/openai/v1/chat/completions",
          key: env["GROQ_API_KEY"],
          model: env["GROQ_MODEL"] || "llama-3.3-70b-versatile",
        }
      : null,
    xai: env["XAI_API_KEY"]
      ? {
          name: "xai",
          url: "https://api.x.ai/v1/chat/completions",
          key: env["XAI_API_KEY"],
          model: env["XAI_MODEL"] || "grok-4-fast",
        }
      : null,
    openrouter: env["OPENROUTER_API_KEY"]
      ? {
          name: "openrouter",
          url: "https://openrouter.ai/api/v1/chat/completions",
          key: env["OPENROUTER_API_KEY"],
          model: env["OPENROUTER_MODEL"] || "google/gemini-2.5-flash",
        }
      : null,
  };

  const order = (env["AI_PROVIDER_ORDER"] || "groq,xai,openrouter")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  return order.map((n) => all[n]).filter((p): p is Provider => !!p);
}

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const body = (await request.json()) as { messages?: Msg[]; system?: string };
        const messages = Array.isArray(body.messages) ? body.messages : [];
        if (messages.length === 0) {
          return new Response("messages are required", { status: 400 });
        }

        const providers = getProviders();
        if (providers.length === 0) {
          return new Response(
            "No AI provider configured. Add GROQ_API_KEY, XAI_API_KEY or OPENROUTER_API_KEY to the environment.",
            { status: 500 },
          );
        }

        const chatMessages = [
          { role: "system", content: body.system || DEFAULT_SYSTEM },
          ...messages.map((m) => ({ role: m.role, content: m.content })),
        ];

        // Try each provider until one starts streaming.
        let upstream: Response | null = null;
        let lastError = "";

        for (const p of providers) {
          const t0 = Date.now();
          try {
            const res = await fetch(p.url, {
              method: "POST",
              signal: AbortSignal.timeout(TIMEOUT_MS),
              headers: { "Content-Type": "application/json", Authorization: `Bearer ${p.key}` },
              body: JSON.stringify({ model: p.model, messages: chatMessages, stream: true, temperature: 0.7 }),
            });
            if (res.ok && res.body) {
              console.log(`[chat] ${p.name} streaming after ${Date.now() - t0}ms`);
              upstream = res;
              break;
            }
            const detail = (await res.text().catch(() => "")).slice(0, 200);
            lastError = `${p.name} ${res.status}: ${detail}`;
            console.warn(`[chat] ${lastError}`);
          } catch (err) {
            lastError = `${p.name}: ${err instanceof Error ? err.message : String(err)}`;
            console.warn(`[chat] ${lastError}`);
          }
        }

        if (!upstream || !upstream.body) {
          return new Response(`The assistant is unavailable right now. (${lastError})`, { status: 502 });
        }

        // Convert the provider's SSE stream into plain text chunks,
        // which is the format the chat UI already reads.
        const decoder = new TextDecoder();
        const encoder = new TextEncoder();
        let buffer = "";

        const stream = new TransformStream<Uint8Array, Uint8Array>({
          transform(chunk, controller) {
            buffer += decoder.decode(chunk, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop() ?? "";
            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed.startsWith("data:")) continue;
              const data = trimmed.slice(5).trim();
              if (!data || data === "[DONE]") continue;
              try {
                const evt = JSON.parse(data) as { choices?: { delta?: { content?: string } }[] };
                const text = evt.choices?.[0]?.delta?.content;
                if (typeof text === "string" && text) {
                  controller.enqueue(encoder.encode(text));
                }
              } catch {
                /* ignore partial json */
              }
            }
          },
        });

        return new Response(upstream.body.pipeThrough(stream), {
          headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-cache" },
        });
      },
    },
  },
});