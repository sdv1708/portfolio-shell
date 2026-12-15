// Cloudflare Worker: serves the static portfolio AND a tiny edge AI endpoint.
//
// Everything except the API routes is handed to the static-assets binding, so
// the site stays "static" — the Worker only adds /api/chat (Workers AI, edge
// inference, no API key, no data stored) and /api/health (capability probe).
//
import { chatMessages, MODEL } from "../src/system-prompt.ts";
import { directAnswer } from "../src/faq.ts";
import { recentTurns, type Turn } from "../src/retrieval.ts";

interface Env {
  // Static Assets binding (configured in wrangler.jsonc).
  ASSETS: { fetch: (req: Request) => Promise<Response> };
  // Workers AI binding.
  AI: {
    run: (model: string, input: unknown) => Promise<ReadableStream>;
  };
}

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/health") {
      return Response.json({ ai: !!env.AI, model: MODEL }, { headers: CORS });
    }

    if (url.pathname === "/api/chat") {
      if (request.method === "OPTIONS") {
        return new Response(null, { headers: CORS });
      }
      if (request.method !== "POST") {
        return new Response("method not allowed", { status: 405, headers: CORS });
      }
      return handleChat(request, env);
    }

    // Everything else: static assets.
    return env.ASSETS.fetch(request);
  },
};

async function handleChat(request: Request, env: Env): Promise<Response> {
  let message = "";
  let history: Turn[];
  try {
    const body = (await request.json()) as { message?: unknown; history?: unknown };
    history = recentTurns(body.history);
    message = typeof body.message === "string" ? body.message.slice(0, 2000) : "";
  } catch {
    return new Response("bad request", { status: 400, headers: CORS });
  }
  if (!message.trim()) {
    return new Response("empty message", { status: 400, headers: CORS });
  }

  const headers = {
    ...CORS,
    "content-type": "text/event-stream",
    "cache-control": "no-store",
  };
  const direct = directAnswer(message, history);
  if (direct) {
    return new Response(`data: ${JSON.stringify({ response: direct })}\n\ndata: [DONE]\n\n`, { headers });
  }

  try {
    const stream = await env.AI.run(MODEL, {
      messages: chatMessages(message, history),
      stream: true,
      max_completion_tokens: 512,
      chat_template_kwargs: { enable_thinking: false },
      temperature: 0.2,
    });
    return new Response(stream, { headers });
  } catch {
    return Response.json({ error: "Inference unavailable" }, { status: 502, headers: CORS });
  }
}
