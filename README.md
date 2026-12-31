# portfolio-shell

The portfolio of Sanjay Dari Veerabasappa. It has two pages, and both use no
framework:

- `/` is the main site. It draws one line figure for each project and has an
  "Ask about my work" panel.
- `/terminal.html` is the original terminal version. Cloudflare serves it at
  `/terminal`.

A small Cloudflare Worker serves the static files. The Worker also has one edge
AI route, so chat works for every visitor without a multi-GB download.

## How chat answers questions

Both pages, the offline answers, and the Worker use `src/profile.ts`. Update that file and
its revision date when a project or role changes. There is no separate search
index to upload. This site does not automatically sync GitHub.

1. Some questions get fixed text on every backend, because a model guess there
   can cost a candidate: work authorization, salary, and start date.
2. For other questions, `src/retrieve.ts` scores every profile entry (each role,
   project, skill group, education, contact, target roles) with BM25 keyword
   ranking, light stemming, and a small synonym table. A follow-up such as
   "what stack did it use?" searches with the subject of the last turn.
3. The Worker passes the best entries and, for a follow-up, up to four recent
   question/answer pairs to [GLM-4.7-Flash](https://developers.cloudflare.com/workers-ai/models/glm-4.7-flash/).
   For a question about a tool, the prompt also states which roles and projects
   name that tool. Retrieval needs no database, API key, or embedding calls.
4. If the Worker probe fails, an installed Gemini Nano runs locally with the
   same prompt. A failed live reply falls back to offline answers built from the
   same retrieval. A question about something the profile does not hold says so.

Conversation context lives in memory. `/clear` and `/exit` reset it. Shell input
history is separate. The Worker rebuilds the system prompt from the profile on
every request and stores no conversations.

To check live answers on your machine, run `npx wrangler dev --port 8787`, then
`node scripts/ask-worker.mjs`.

**WebLLM is opt-in only.** In chat, `/local` downloads a ~0.9GB Llama-3.2-1B to
run fully in the browser — for visitors who want 100% private/offline inference.
It is hardened against the usual `Cache.add()` failures (persistent storage,
quota pre-check, IndexedDB cache, resume-on-retry) and never runs automatically.

## Stack

- Vite + TypeScript (strict mode), native DOM APIs, CSS
- Cloudflare Worker (`worker/index.ts`): Static Assets + `/api/chat` (Workers AI)
- No API keys, no localStorage/cookies, no analytics, no external DB
- Optional, lazy-loaded `@mlc-ai/web-llm` from CDN (only when `/local` is used)

## Develop

```bash
npm install
npm run dev        # vite — UI only; ask falls back to canned Q&A (no /api)
npm run cf-dev     # build + wrangler dev — full stack incl. Workers AI
```

## Build

```bash
npm test           # Node 22.18+ or Node 24
npm run build      # tsc + vite build -> dist/
```

## Deploy (Cloudflare Workers)

```bash
npm run deploy     # build + deploy to both addresses
```

The site has two addresses with the same content:

- `https://portfolio-shell-etr.pages.dev/` (Cloudflare Pages, `pages/`). Share this one.
  The Open Graph tags in `index.html` point to it.
- `https://portfolio-shell.dvsanjay9.workers.dev/` (the Worker). LinkedIn cannot
  connect to `workers.dev`, so a link to this address gets no preview there.

`pages/functions/api/[[route]].ts` runs the Worker's API routes on Pages.

The Worker serves `dist/` as Static Assets and adds `/api/chat` (Workers AI)
and `/api/health`. The `AI` binding needs no secret — see `wrangler.jsonc`.
First deploy will prompt you to authenticate with Cloudflare.

### Auto-deploy on push (CI)

`.github/workflows/deploy.yml` builds and deploys on every push to `main`. One-time setup — add two repo secrets
(GitHub → Settings → Secrets and variables → Actions):

| Secret | Where to get it |
| --- | --- |
| `CLOUDFLARE_API_TOKEN` | dash.cloudflare.com → My Profile → API Tokens → Create Token. Use the **Edit Cloudflare Workers** template, then add **Account → Workers AI → Read** so the `AI` binding deploys. The token also needs **Account → Cloudflare Pages → Edit**. |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare dashboard → Workers & Pages → right sidebar **Account ID**. |

After the secrets exist, the next push ships automatically. Trigger it by hand
anytime from the Actions tab (**Run workflow**).

## Source layout

| File            | Responsibility                                            |
| --------------- | --------------------------------------------------------- |
| `index.html`, `src/site/main.ts` | main site: renders the profile, plays figures, runs the Ask panel |
| `src/site/content.ts` | what the main site shows for each project and role, built from the profile |
| `src/site/figures.js`, `src/site/vg-figures.js` | project line figures, drawn with the hairline kernel in `public/hl-kernel.js` |
| `src/site/stock.ts` | stock figures from `@lucasmarkes/hairline` (MIT), loaded on scroll |
| `terminal.html`, `src/main.ts` | terminal page: entry, toolbar, title bar, router |
| `src/terminal.ts` | div terminal: render, input, history, tab, cursor       |
| `src/profile.ts` | canonical profile, projects, experience, skills, contact |
| `src/commands.ts` | command handlers and profile presentation               |
| `src/llm.ts`    | backend cascade, Gemini Nano, Workers AI, WebLLM, streaming |
| `src/faq.ts`    | direct facts and offline answers                 |
| `src/retrieve.ts` | BM25 profile search and bounded conversation history |
| `src/system-prompt.ts` | system instructions + generated profile context    |
| `src/themes.ts` | theme definitions + runtime switching                     |
| `src/ascii.ts`  | hardcoded ASCII banner                                    |
| `worker/index.ts` | Cloudflare Worker: Static Assets + `/api/chat` (Workers AI) |

## Commands

`ask · profile · whoami · about · skills · projects · experience · education ·
contact · theme · history · clear · exit · help`

Update public profile facts in `src/profile.ts`. The terminal views, offline
Q&A, and all LLM backends consume that same record.

Choose a command from the toolbar or type it into the prompt. On a phone the
toolbar wraps and the prompt has a visible Run or Send button.

Use `theme` to open the theme picker. You can also type a name such as
`dracula`, or use `theme dracula`.

Type `ask` to chat. In chat mode: `/exit · /clear · /model · /theme · /help`,
plus `/local` where WebGPU is available. Use **Stop** or Escape to cancel a
reply. If live AI is unavailable, chat answers from the offline profile.
