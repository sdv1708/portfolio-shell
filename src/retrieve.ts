// Retrieval over the canonical profile.
//
// The profile is split into small documents: one per project, one per role,
// one per skill group, plus education, contact, and basics. A question is
// scored against every document with BM25 (a standard keyword-ranking formula),
// after light stemming and a small synonym table. The offline answers and the
// prompts for every live model use the documents that score best, so each
// answer is built from the facts that match the question.
//
// Keep this module free of DOM and Worker-specific APIs.

import { PROFILE, type Project, type Role } from "./profile.ts";

export type DocKind = "project" | "role" | "education" | "skills" | "contact" | "basics" | "career" | "personal";

export interface Doc {
  id: string;
  kind: DocKind;
  title: string;
  /** One-line summary, used in lists. */
  line: string;
  /** Sentences that can be quoted in an answer, in profile order. */
  sentences: string[];
  /** The full fact text given to a live model. */
  facts: string;
  project?: Project;
  role?: Role;
}

export interface Hit {
  doc: Doc;
  score: number;
}

/** One earlier question and its answer in the same chat. */
export interface Turn {
  question: string;
  answer: string;
}

/** The last 4 complete turns, trimmed. Never accept caller-supplied message roles. */
export function recentTurns(value: unknown): Turn[] {
  if (!Array.isArray(value)) return [];
  return value.slice(-4).flatMap((turn) =>
    typeof turn?.question === "string" && typeof turn.answer === "string" &&
    turn.question.trim() && turn.answer.trim()
      ? [{ question: turn.question.slice(0, 400), answer: turn.answer.slice(0, 700) }]
      : [],
  );
}

// ---------------------------------------------------------------- text

const STOP = new Set(
  ("a an and are as at be been but by can could did do does doing for from had has have he her him his how i if in " +
    "into is it its me my no not of on or our she so some than that the their them then there these they this to " +
    "us was we were what when where which whom why will with would you your yours sanjay sanjays dv tell show " +
    "give list describe explain about please any much many more most also just like know " +
    "good best great strongest biggest main favorite proud hardest recent recently lately really used use using " +
    "show shows whats summarize summarise summary overview kind sort thing things sanjay's ever should")
    .split(" "),
);

/** Lowercase word stems, with stop words removed. */
export function terms(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/\b([a-z0-9]+)-([a-z0-9]+)\b/g, "$1$2 $1 $2")
    .split(/[^a-z0-9+#.]+/)
    .map((w) => w.replace(/^[.]+|[.]+$/g, ""))
    .filter((w) => w.length > 1 && !STOP.has(w))
    .map(stem);
}

function stem(w: string): string {
  if (/^\d/.test(w) || w.length <= 3) return w;
  if (w.endsWith("ies") && w.length > 4) return w.slice(0, -3) + "y";
  if (/(ss|us|is)$/.test(w)) return w;
  if (/(xes|ches|shes|sses)$/.test(w)) return w.slice(0, -2);
  if (w.endsWith("s")) w = w.slice(0, -1);
  if (w.endsWith("ing") && w.length > 5) return w.slice(0, -3);
  if (w.endsWith("ed") && w.length > 4) return w.slice(0, -2);
  if (w.endsWith("ion") && w.length > 6) return w.slice(0, -3);
  if (w.endsWith("e") && w.length > 4) return w.slice(0, -1);
  return w;
}

// A question word on the left also searches for the words on the right.
// Keys and values are written plain; they go through the same stemmer.
const SYNONYMS: Record<string, string> = {
  eval: "evaluation evaluate benchmark deepeval ragas langsmith",
  evaluation: "eval evaluate benchmark deepeval ragas langsmith",
  evaluate: "evaluation eval benchmark",
  benchmark: "evaluation benchmarking livecodebench",
  test: "tests testing evaluation",
  relocate: "relocation location anywhere",
  relocation: "relocate location anywhere",
  move: "relocate location",
  based: "location",
  live: "location",
  city: "location",
  where: "location",
  remote: "location remote",
  contact: "email linkedin github reach",
  email: "contact",
  reach: "contact email",
  hire: "fit target",
  hiring: "fit target",
  visa: "authorization opt sponsorship",
  sponsor: "authorization opt sponsorship visa",
  sponsorship: "authorization opt visa",
  opt: "authorization visa",
  authorization: "visa opt",
  authorized: "authorization visa opt",
  yourself: "background summary",
  kv: "key value kvctl",
  postgres: "postgresql",
  personal: "outside hobby",
  progress: "in-progress roadmap",
  online: "demo hosted",
  demos: "demo hosted online",
  hosted: "demo online",
  aws: "aws bedrock ecs",
  study: "education degree university",
  studied: "education degree university",
  school: "education university",
  college: "education university",
  degree: "education",
  masters: "education master",
  graduate: "education",
  skill: "skills stack",
  stack: "skills technologies",
  tech: "skills technologies",
  tools: "skills",
  language: "languages",
  backend: "api apis fastapi postgresql sql service services concurrency",
  api: "apis fastapi rest",
  ai: "llm llms model models agent rag",
  llm: "llms model models ai",
  agent: "agents agentic multi-agent langgraph",
  agentic: "agent agents",
  rag: "retrieval retrieval-augmented",
  retrieval: "rag search",
  cloud: "aws azure cloudflare",
  kubernetes: "aks helm kubernetes",
  k8s: "kubernetes aks helm",
  database: "postgresql mysql sqlite redis",
  db: "database postgresql mysql",
  decide: "decision rule rules engine logic",
  decision: "decide rule rules",
  outcome: "outcomes finding findings rule",
  current: "present now",
  currently: "present now",
  now: "present",
  job: "role",
  ml: "machine learning model regression",
  router: "routes routing route",
  routing: "router routes route",
  security: "confidential fails closed",
  private: "confidential self-hosted",
};

/** Terms that say what kind of thing is asked about, not which thing. */
const GENERIC = new Set(
  terms("project projects work worked working built build role roles experience job company app application system thing employed employer employers employment"),
);

// ---------------------------------------------------------------- documents

// Names visitors use for a project. They help search but never appear in an answer.
const PROJECT_ALIASES: Record<string, string> = {
  "portfolio-shell": "this site chatbot portfolio website assistant",
  "ai-model-benchmark": "benchmark benchmarking evalscope livecodebench aa-lcr performance studio",
  "intelligence-copilot": "copilot meeting brief",
  postmortem: "postmortem post-mortem incident outage on-call",
  evaltrust: "eval-trust langsmith ragas open source",
  "concurrent-reservation": "reservation booking hotel",
  "distributed-kv-store": "kv key value kvctl write-ahead log",
  "data-structures-algorithms": "dsa neetcode leetcode",
  "gpt-scratch": "gpt transformer",
  "project-overrun-advisor": "overrun effort variance",
  "supply-os-demo": "supply chain inventory planner",
  "curb-IQ": "parking",
  "predictive-pantry": "pantry instacart",
  "literacy-insights": "literacy",
};

function projectDoc(p: Project, i: number): Doc {
  const status =
    p.status === "open-source"
      ? `open-source contribution (${p.role ?? "contributor"})`
      : p.status === "in-progress"
        ? "in progress"
        : p.status === "additional"
          ? "additional project"
          : "featured project";
  const repo = p.repo.split("/").pop() ?? "";
  return {
    id: `project:${repo || i}`,
    kind: "project",
    title: p.name,
    line: `${p.name} [${p.status}]: ${p.description}`,
    sentences: [p.description, ...p.highlights],
    facts:
      `Portfolio project (not a job) ${p.name}: ${status}. Repository: https://${p.repo}. ` +
      (p.links?.length ? `Links: ${p.links.map((l) => `${l.label}${l.demo ? " (public demo)" : ""} ${l.url}`).join("; ")}. ` : "") +
      `Technologies: ${p.technologies.join(", ")}. ${p.description} ${p.highlights.join(" ")}`,
    project: p,
  };
}

function roleDoc(r: Role, i: number): Doc {
  const head = `${r.title} at ${r.company} (${r.dates}, ${r.location}).`;
  return {
    id: `role:${i}`,
    kind: "role",
    title: r.company,
    line: `${r.title} at ${r.company} (${r.dates})`,
    sentences: r.achievements,
    facts: `Job at ${r.company}${i === 0 ? " (current role)" : ""}: ${head} ${r.context ?? ""} ${r.achievements.join(" ")}`.replace(/\s+/g, " "),
    role: r,
  };
}

function buildDocs(): Doc[] {
  const docs: Doc[] = [];
  PROFILE.experience.forEach((r, i) => docs.push(roleDoc(r, i)));
  PROFILE.projects.forEach((p, i) => docs.push(projectDoc(p, i)));
  for (const g of PROFILE.skills) {
    docs.push({
      id: `skills:${g.label}`,
      kind: "skills",
      title: `${g.label} skills`,
      line: `${g.label}: ${g.items.join(", ")}`,
      sentences: [`${g.label}: ${g.items.join(", ")}.`],
      facts: `Skills, ${g.label}: ${g.items.join(", ")}.`,
    });
  }
  const edu = PROFILE.education.map((e) => `${e.degree}, ${e.institution} (${e.graduation})`);
  docs.push({
    id: "education",
    kind: "education",
    title: "Education",
    line: edu.join("; "),
    sentences: edu.map((e) => e + "."),
    facts: `Education: ${edu.join("; ")}.`,
  });
  const contacts = PROFILE.contacts.map((c) => `${c.label}: ${c.value}`);
  docs.push({
    id: "contact",
    kind: "contact",
    title: "Contact",
    line: contacts.join(", "),
    sentences: [`Contact details: ${contacts.join(", ")}.`],
    facts: `Contact: ${contacts.join(", ")}.`,
  });
  const basics = [
    `${PROFILE.fullName} (goes by ${PROFILE.preferredName}). Headline (not a job title): ${PROFILE.headline}.`,
    `Location: ${PROFILE.location}.`,
    `Work authorization: ${PROFILE.workAuthorization}.`,
    `Target roles: ${PROFILE.targetRoles.map((t) => t.title).join(", ")}.`,
    PROFILE.summary,
  ];
  const fit = PROFILE.targetRoles.map((t) => `${t.title}: ${t.evidence} Example project: ${t.project}.`);
  docs.push({
    id: "career",
    kind: "career",
    title: "Target roles",
    line: PROFILE.targetRoles.map((t) => t.title).join(", "),
    sentences: fit,
    facts: `Target roles and the evidence for each (these are roles he is looking for, not past titles): ${fit.join(" ")}`,
  });
  docs.push({
    id: "personal",
    kind: "personal",
    title: "Outside work",
    line: `Outside work, ${PROFILE.preferredName} is ${PROFILE.personalProject}`,
    sentences: [`Outside work, ${PROFILE.preferredName} is ${PROFILE.personalProject}`],
    facts: `Outside work: ${PROFILE.personalProject}`,
  });
  docs.push({
    id: "basics",
    kind: "basics",
    title: PROFILE.fullName,
    line: basics.slice(0, 3).join(" "),
    sentences: basics,
    facts: basics.join(" "),
  });
  return docs;
}

// Extra search words per document. They help a question find the document but never appear in an answer.
function hiddenKeys(d: Doc): string {
  if (d.kind === "role" && d.id === "role:0") return "current present now today currently";
  if (d.kind === "contact") return "contact email reach linkedin github phone";
  if (d.kind === "basics") return "location relocate relocation anywhere visa sponsorship authorization opt who yourself bio background summary introduce";
  if (d.kind === "education") return "education degree university school study graduate masters bachelor";
  if (d.kind === "skills") return "skills stack technologies tools languages";
  if (d.kind === "career") return "hire hiring fit suited suitable suit match target looking seeking strengths strength candidate why open roles positions position opportunities thrive apply";
  if (d.kind === "personal") return "hobby hobbies outside free time fun interests personal weekend motorcycle";
  if (d.kind === "project") {
    const demo = d.project!.links?.some((l) => l.demo) ? " demo online try hosted public" : "";
    return (PROJECT_ALIASES[d.project!.repo.split("/").pop() ?? ""] ?? "") + demo;
  }
  return "";
}

export const DOCS: Doc[] = buildDocs();

/** One line per role, newest first. */
export const workSummary = PROFILE.experience.map((r) => `${r.title} at ${r.company} (${r.dates})`).join("\n");

// ---------------------------------------------------------------- index

interface Indexed {
  doc: Doc;
  tf: Map<string, number>;
  len: number;
}

function index(docs: Doc[]): { rows: Indexed[]; df: Map<string, number>; avg: number } {
  const rows = docs.map((doc) => {
    const tf = new Map<string, number>();
    const add = (text: string, weight: number) => {
      for (const t of terms(text)) tf.set(t, (tf.get(t) ?? 0) + weight);
    };
    add(doc.title, 3);
    if (doc.project) add(`${doc.project.repo.split("/").pop()} ${doc.project.technologies.join(" ")}`, 2);
    if (doc.role) add(`${doc.role.company} ${doc.role.title}`, 2);
    add(hiddenKeys(doc), 2);
    add(doc.facts, 1);
    let len = 0;
    for (const v of tf.values()) len += v;
    return { doc, tf, len };
  });
  const df = new Map<string, number>();
  for (const r of rows) for (const t of r.tf.keys()) df.set(t, (df.get(t) ?? 0) + 1);
  const avg = rows.reduce((s, r) => s + r.len, 0) / rows.length;
  return { rows, df, avg };
}

const INDEX = index(DOCS);
const SYN = new Map(Object.entries(SYNONYMS).map(([k, v]) => [stem(k), terms(v)]));

/** The question's stems, each with a weight: 1 for its own words, 0.5 for synonyms. */
export function queryTerms(question: string): Map<string, number> {
  const all = terms(question);
  const own = all.some((t) => !GENERIC.has(t)) ? all.filter((t) => !GENERIC.has(t)) : all;
  const q = new Map<string, number>();
  for (const t of own) {
    q.set(t, Math.max(q.get(t) ?? 0, 1));
    for (const s of SYN.get(t) ?? []) if (!q.has(s)) q.set(s, 0.6);
  }
  return q;
}

/** Question words that appear nowhere in the profile, such as a project it does not hold. */
export function unknownTerms(question: string): string[] {
  const raw = question.toLowerCase().replace(/[’']/g, "").replace(/\b([a-z0-9]+)-([a-z0-9]+)\b/g, "$1$2").split(/[^a-z0-9+#]+/).filter(Boolean);
  return raw.filter((w) => {
    const t = terms(w);
    return w.length >= 4 && t.length === 1 && !GENERIC.has(t[0]) && !INDEX.df.has(t[0]) && !SYN.has(t[0]);
  });
}

/** Documents ranked by BM25 score, best first. Documents with no matching term are left out. */
export function search(question: string, limit = 8): Hit[] {
  const q = queryTerms(question);
  const N = INDEX.rows.length, k1 = 1.2, b = 0.75;
  const hits: Hit[] = [];
  for (const r of INDEX.rows) {
    let score = 0;
    for (const [t, w] of q) {
      const f = r.tf.get(t);
      if (!f) continue;
      const n = INDEX.df.get(t) ?? 0;
      const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
      score += w * idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * r.len) / INDEX.avg)));
    }
    if (score > 0) hits.push({ doc: r.doc, score });
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}

/** True when the question names something specific, not only "projects" or "work". */
export function hasSpecificTerms(question: string): boolean {
  return terms(question).some((t) => !GENERIC.has(t));
}

/** A document's sentences ranked by how many question terms each one holds. Ties keep profile order. */
export function rankSentences(doc: Doc, question: string): { text: string; score: number }[] {
  const q = queryTerms(question);
  const own = new Set(terms(`${doc.title} ${doc.role?.company ?? ""} ${doc.project?.repo.split("/").pop() ?? ""}`));
  return doc.sentences
    .map((text, i) => {
      let score = 0;
      for (const t of new Set(terms(text))) if (!own.has(t)) score += q.get(t) ?? 0;
      return { text, score, i };
    })
    .sort((a, b) => b.score - a.score || a.i - b.i);
}

// ---------------------------------------------------------------- follow-ups

const FOLLOW_UP =
  /\b(it|its|that|this|those|these|them|they|one|first|second|third|last|more|else|same|there)\b|^\s*(and|why|how so|what about|how about|also)\b/i;
const ORDINALS = ["first", "second", "third", "fourth"];

// Nickname words too common to name a project on their own in a question.
const WEAK_ALIASES = new Set("site website portfolio assistant open source booking hotel inventory incident outage planner meeting brief value".split(" "));

/** The projects and employers a question names itself: by name, repository, nickname, or company. */
export function namedDocs(question: string): Doc[] {
  const q = ` ${question.toLowerCase().replace(/[^a-z0-9]+/g, " ")} `;
  const has = (phrase: string) => {
    const p = phrase.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    return p.length > 2 && q.includes(` ${p} `);
  };
  return DOCS.filter((d) => {
    if (d.role) return has(d.role.company.split(/[ (]/)[0]) || has(d.role.company);
    if (!d.project) return false;
    const repo = d.project.repo.split("/").pop() ?? "";
    return has(d.title) || has(repo.replace(/-/g, " ")) ||
      (PROJECT_ALIASES[repo] ?? "").split(" ").some((a) => a.length > 3 && !WEAK_ALIASES.has(a) && has(a));
  });
}

/** Documents named in a text, in the order the text first names them. */
export function mentioned(text: string): Doc[] {
  const lower = text.toLowerCase();
  return DOCS.filter((d) => d.kind === "project" || d.kind === "role")
    .map((d) => ({ d, at: lower.indexOf(d.title.toLowerCase()) }))
    .filter((x) => x.at >= 0)
    .sort((a, b) => a.at - b.at)
    .map((x) => x.d);
}

/**
 * What a follow-up refers to. "What stack did it use?" or "tell me more about the second one"
 * refers to the subject of the last turn. Returns undefined for a question that stands alone.
 */
export function followUpSubject(question: string, history: Turn[] = []): { query: string; subjects: Doc[] } | undefined {
  const last = history.at(-1);
  if (!last || !FOLLOW_UP.test(question)) return undefined;
  // "The difference between that and Supply OS" keeps both subjects.
  const comparison = /\b(compare|comparison|difference|differ\w*|versus|vs|unlike)\b/i.test(question);
  if (namedDocs(question).length && !comparison) return undefined;
  const named = mentioned(last.answer);
  const ordinal = ORDINALS.findIndex((w) => new RegExp(`\\b${w}\\b`, "i").test(question));
  if (ordinal >= 0 && named[ordinal]) return { query: `${named[ordinal].title} ${question}`, subjects: [named[ordinal]] };
  if (named.length && named.length <= 3) return { query: `${named.map((d) => d.title).join(" ")} ${question}`, subjects: named };
  const earlier = search(last.question).find((h) => h.doc.kind === "project" || h.doc.kind === "role");
  return { query: `${last.question} ${question}`, subjects: earlier ? [earlier.doc] : [] };
}

/** The text to search for a question in a chat, with the subject of a follow-up added. */
export function focusQuery(question: string, history: Turn[] = []): string {
  return followUpSubject(question, history)?.query ?? question;
}

/**
 * The facts to give a live model for one question: the documents that match it best.
 * The basics and contact facts already sit in the system prompt, so they come here only when they match.
 */
export function contextFor(question: string, history: Turn[] = [], max = 5): string {
  const hits = search(focusQuery(question, history), max);
  const docs = hits.length ? hits.map((h) => h.doc) : DOCS.filter((d) => d.kind === "role").slice(0, 2);
  return docs.map((d) => `- ${d.facts}`).join("\n");
}
