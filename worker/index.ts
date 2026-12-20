// Cloudflare Worker: serves the static portfolio AND a tiny edge AI endpoint.
//
// Everything except the API routes is handed to the static-assets binding, so
// the site stays "static" — the Worker only adds /api/chat (Workers AI, edge
// inference, no API key, no data stored) and /api/health (capability probe).
//
// Built and bundled by Wrangler (esbuild), separately from the Vite frontend.
// It is intentionally excluded from the frontend tsconfig.

import { SYSTEM_PROMPT, userPrompt } from "../src/system-prompt.ts";
import { policyAnswer } from "../src/faq.ts";

// Small, active instruct model. Each request carries only the profile facts that match the question.
// GLM-4.7-Flash replaced Llama 3.2 3B, which gave weak answers. Thinking stays off,
// so the stream holds only the answer text, in OpenAI form (choices[0].delta.content).
const MODEL = "@cf/zai-org/glm-4.7-flash";

interface Env {
  // Static Assets binding (configured in wrangler.jsonc).
  ASSETS: { fetch: (req: Request) => Promise<Response> };
  // Workers AI binding.
  AI: {
    run: (model: string, input: unknown) => Promise<ReadableStream | { response?: string }>;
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
      return Response.json({ ai: true, model: MODEL }, { headers: CORS });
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
  try {
    const body = (await request.json()) as { message?: unknown };
    message = typeof body.message === "string" ? body.message.slice(0, 2000) : "";
  } catch {
    return new Response("bad request", { status: 400, headers: CORS });
  }
  if (!message.trim()) {
    return new Response("empty message", { status: 400, headers: CORS });
  }

  // Some questions get fixed text from the profile, never a model answer (see policyAnswer).
  const fixed = policyAnswer(message);
  if (fixed) {
    return new Response(`data: ${JSON.stringify({ response: fixed })}\n\ndata: [DONE]\n\n`, {
      headers: { "content-type": "text/event-stream", "cache-control": "no-cache", ...CORS },
    });
  }

  try {
    const stream = (await env.AI.run(MODEL, {
      stream: true,
      max_completion_tokens: 512,
      temperature: 0.2,
      chat_template_kwargs: { enable_thinking: false },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: userPrompt(message) },
      ],
    })) as ReadableStream;

    // Workers AI already returns a text/event-stream of `data: {...}` chunks;
    // pass it straight through to the browser.
    return new Response(stream, {
      headers: {
        "content-type": "text/event-stream",
        "cache-control": "no-cache",
        ...CORS,
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "inference error";
    return new Response(JSON.stringify({ error: msg }), {
      status: 502,
      headers: { "content-type": "application/json", ...CORS },
    });
  }
}
