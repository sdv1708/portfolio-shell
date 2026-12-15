import { PROFILE, type Project, type Role } from "./profile.ts";

export interface Turn {
  question: string;
  answer: string;
}

// Only complete, recent Q&A pairs. Never accept caller-supplied message roles.
export function recentTurns(value: unknown): Turn[] {
  if (!Array.isArray(value)) return [];
  return value.slice(-4).flatMap((turn) =>
    typeof turn?.question === "string" && typeof turn.answer === "string" &&
    turn.question.trim() && turn.answer.trim()
      ? [{ question: turn.question.slice(0, 400), answer: turn.answer.slice(0, 700) }]
      : [],
  );
}

export const RAG_DEFINITION =
  "RAG stands for Retrieval-Augmented Generation. It retrieves relevant information " +
  "from a source, then gives that evidence to a language model to help it answer. " +
  "For example, this chat looks up relevant entries in Sanjay’s portfolio before answering.";

export const normalize = (text: string) =>
  text.toLowerCase().replace(/\br[. ]a[. ]g\b/g, "rag").replace(/\bpostgres\b/g, "postgresql").replace(/[^a-z0-9]+/g, " ").trim();

const PROJECT_ALIASES: Partial<Record<string, string[]>> = {
  "ai-model-benchmark": [
    "benchmark", "benchmarking",
    "evalscope",
    "livecodebench",
    "aa-lcr",
    "performance studio",
  ],
  "intelligence-copilot": ["copilot", "meeting intelligence", "meeting brief"],
  postmortem: ["postmortem", "post-mortem"],
  evaltrust: ["open source", "evaltrust", "eval-trust", "langsmith", "ragas"],
  "concurrent-reservation": ["reservation api", "reservation", "stay inventory", "expired holds"],
  "distributed-kv-store": ["kv store", "distributed kv", "key value", "kvctl", "write-ahead log"],
  "data-structures-algorithms": ["data structures", "dsa", "neetcode"],
  "gpt-scratch": ["gpt from scratch", "gpt scratch"],
  "project-overrun-advisor": ["overrun", "effort variance"],
  "supply-os-demo": ["supply chain", "transferdesk"],
  "curb-IQ": ["parking"],
  "predictive-pantry": ["pantry", "instacart"],
  "literacy-insights": ["literacy"],
};

const ROLE_ALIASES: Record<string, string[]> = {
  "Virtual Gold": ["virtualgold", "current role", "current job", "current work", "currently working", "works now"],
  "Connyct - CampusAI": ["connyct", "campusai", "campus ai", "internship", "recommendation service", "recommendation system"],
  "University of Maryland, Community Preservation Trust": ["community preservation trust", "rental portal", "umd job"],
  "IQVIA": ["iqvia"],
};

interface Entry {
  aliases: string[];
  text: string;
  role?: Role;
  project?: Project;
}

export const workSummary = PROFILE.experience
  .map(r => `${r.title} at ${r.company} (${r.dates})`).join("\n");
export const projectSummary = PROFILE.projects
  .map(p => `- ${p.name} [${p.status}]: ${p.description}`).join("\n");
export const education = PROFILE.education
  .map(e => `- ${e.degree}, ${e.institution} (${e.graduation})`).join("\n");
export const contact = PROFILE.contacts.map(c => `- ${c.label}: ${c.value}`).join("\n");
export const skills = PROFILE.skills.map(s => `${s.label}: ${s.items.join(", ")}`).join("\n");

const entries: Entry[] = [
  ...PROFILE.experience.map(role => ({
    role,
    aliases: [role.company, ...(ROLE_ALIASES[role.company] ?? [])],
    text: [`Employment: ${role.company} — ${role.title} (${role.dates}, ${role.location})`,
      role.context, ...role.achievements].filter(Boolean).join(" "),
  })),
  ...PROFILE.projects.map(project => {
    const slug = project.repo.split("/").pop()!;
    return {
      project,
      aliases: [project.name, slug, ...(PROJECT_ALIASES[slug] ?? [])],
      text: [`Portfolio project: ${project.name} [${project.status}] ${project.role ?? ""}`, project.description,
        project.technologies.join(", "), ...project.highlights, "https://" + project.repo,
        ...(project.links ?? []).map(link => link.label + " " + link.url)].join("\n"),
    };
  }),
];

const ragExamples = entries.filter(e => e.project?.technologies.includes("RAG") ||
  e.role?.achievements.some(a => /retrieval-augmented/i.test(a)));

export const ragUsage = ragExamples.map(e => e.role
  ? `- ${e.role.company} — ${e.role.achievements[0]}`
  : `- ${e.project!.name} — ${e.project!.highlights[0]}`).join("\n");

export const mentionsRag = (q: string) => /\b(rag|retrieval augmented generation)\b/.test(q);

// The corpus is small. Index whole words once and weight rare terms more
// heavily so a distinctive technology outranks a generic term like "API".
const stop = new Set(("a about an and are as at be build built by can could did do does for from " +
  "give has have he his how i in is it its me more of on or project projects role roles sanjay " +
  "full form last previous use tech working now show some tell that the their them there they this to used using was were what when where " +
  "which who with work worked would you your").split(" "));
const terms = (text: string) => new Set(normalize(text).split(" ").filter(t => t.length > 1 && !stop.has(t)));
const index = entries.map(entry => ({ entry, words: terms(entry.text.split("https://")[0]) }));
const frequency = new Map<string, number>();
for (const { words } of index) {
  for (const term of words) frequency.set(term, (frequency.get(term) ?? 0) + 1);
}

function rank(query: string) {
  const q = " " + normalize(query) + " ";
  const words = terms(q);
  return index.map(({ entry, words: indexed }) => {
    const named = entry.aliases.some(a => q.includes(" " + normalize(a) + " "));
    let score = named ? 100 : 0;
    for (const term of words) {
      if (indexed.has(term)) score += Math.log(1 + entries.length / frequency.get(term)!);
    }
    return { entry, named, score };
  }).filter(hit => hit.score > 0).sort((a, b) => b.score - a.score);
}

export function retrieve(question: string, history: Turn[] = []) {
  const q = normalize(question);
  const current = rank(q);
  const named = current.filter(hit => hit.named);
  const followUp = /\b(it|its|that|this|there|those|these|them|they|first|second|third|more|else|previous|then)\b|^(and |why|how so|what about|what stack|what tech)/.test(q);
  const contextual: Entry[] = [];
  const comparison = /\b(compare|comparison|difference|differs?|versus|vs|unlike)\b/.test(q);
  if ((!named.length || comparison) && followUp && !mentionsRag(q)) {
    for (const turn of history.slice().reverse()) {
      const prior = rank(turn.question);
      const mentions = rank(turn.answer).filter(hit => hit.named);
      const selected = prior[0]?.named ? prior.filter(hit => hit.named) : mentions.length ? mentions : prior;
      if (!prior[0]?.named && mentionsRag(normalize(turn.question))) {
        contextual.push(...ragExamples);
        break;
      }
      if (selected.length) {
        contextual.push(...selected.slice(0, 3).map(hit => hit.entry));
        break;
      }
    }
  }
  // Keep explicit comparisons, but avoid unrelated hits from a shared stack.
  const relevant = named.length || contextual.length || mentionsRag(q) ? named : current;
  const hits = [...new Set([...contextual, ...relevant.map(hit => hit.entry)])].slice(0, 4);
  const sections: string[] = [];
  if (mentionsRag(q)) {
    sections.push(RAG_DEFINITION);
    hits.push(...ragExamples);
  }
  const focused = named.length > 0 || contextual.length > 0;
  if (!focused && /\b(current|currently|now|today|latest|present|employer|where does|where is he working|working on|job)\b/.test(q)) {
    const employer = entries.find(e => e.role?.dates.endsWith("Present"));
    if (employer) sections.push(employer.text);
  }
  if (!focused && /\b(about himself|about him|about yourself|about sanjay|background|bio|introduce|summary|who is|who are|profile|overview|tell me about you)\b/.test(q)) {
    sections.push(PROFILE.summary, workSummary);
  }
  if (/\b(looking for|interested in|target|seeking|available|open to|hire|hiring|opportunities)\b/.test(q)) {
    sections.push("Interested in: " + PROFILE.targetRoles.join(", "));
  }
  if (/\b(education|college|university|umd|school|studied|degree|master|masters|graduation|graduate|graduated|pes)\b/.test(q)) sections.push(education);
  if (/\b(contact|email|reach|linkedin|github|hire)\b/.test(q)) sections.push(contact);
  if (/\b(visa|opt|authorization|authorized|sponsorship|sponsor|work permit)\b/.test(q)) sections.push(PROFILE.workAuthorization);
  if (/\b(skills?|stack|technologies|languages|tools)\b/.test(q) && !contextual.length && !named.length) sections.push(skills);
  if (/\b(experience|career|jobs?|roles?|employers?|employment|history|worked|previously|before)\b/.test(q) && !named.length) sections.push(workSummary);
  if (/\b(projects?|built|portfolio)\b/.test(q) && !focused && !mentionsRag(q)) sections.push("Portfolio projects:\n" + projectSummary);
  const matches = [...new Set(hits)];
  return {
    matches,
    focused,
    // A newly named subject starts a fresh topic unless this is a comparison.
    newTopic: named.length > 0 && !followUp && !comparison,
    evidence: [...sections, ...matches.map(entry => entry.text)].join("\n\n").slice(0, 6500),
  };
}
