// Offline answers and fixed answers. No model and no network.
//
// directAnswer() holds the questions that every backend answers with fixed text,
// because a model guess there can cost a candidate (work authorization, salary,
// start date). answerFromFaq() builds an offline answer from the profile documents
// that match the question best (see retrieve.ts). It runs when no live model is reachable.

import { introduction, PROFILE } from "./profile.ts";
import { MODEL_NAME } from "./system-prompt.ts";
import {
  DOCS, focusQuery, hasSpecificTerms, mentioned, namedDocs, rankSentences, search, terms, unknownTerms,
  type Doc, type Hit, type Turn,
} from "./retrieve.ts";

const NAME = PROFILE.preferredName;

const FALLBACK =
  `I could not find that in ${NAME}'s profile. Offline answers cover his roles, projects, ` +
  "skills, education, work authorization, and contact details. Try asking about one of those.";

const EMAIL = PROFILE.contacts.find((c) => c.label === "email")?.value ?? "";

/**
 * Questions that every backend answers with fixed text from the profile, never with a model.
 * Work authorization, salary, and start date are here: a model can guess wrong, and a wrong
 * answer costs a candidate.
 */
export function directAnswer(question: string, history: Turn[] = []): string | undefined {
  const q = question.toLowerCase().replace(/[’']/g, "").replace(/[?!.]+$/, "").trim();
  const asks: string[] = [];
  if (/\b(visa|sponsor\w*|h-?1b|green card|citizen\w*|work authori[sz]\w*|authori[sz]ed to work|work permit|opt)\b/.test(q) && !/\bopt (in|out)\b/.test(q)) {
    asks.push(`${NAME} has ${PROFILE.workAuthorization}. He is happy to discuss sponsorship and timing by email.`);
  }
  if (/\b(salary|compensation|pay expectations?|pay range|hourly rate|expected pay)\b/.test(q)) {
    asks.push(`${NAME} has not published compensation expectations.`);
  }
  if (/\b(start date|join date|notice period|available to start|when (?:can|could|would) (?:he|sanjay|you) (?:join|start))\b/.test(q)) {
    asks.push("His earliest start date is not listed.");
  }
  if (/\b(relocat\w*|willing to move|move to|where (?:is he|are you|does he) (?:based|located|live)|located|location|based in)\b/.test(q)) {
    asks.push(`${NAME} is ${lowerFirst(PROFILE.location)}.`);
  }
  if (asks.length) return `${asks.join(" ")} You can reach him at ${EMAIL}.`;

  if (/^(?:whoami|who is sanjay|who are you|tell me about (?:sanjay|yourself|him)|introduce (?:sanjay|yourself)|bio)$/.test(q)) {
    return introduction("third");
  }
  // Demo links: a model guess here sends a visitor to a dead page.
  if (/\b(demos?|try (?:it |them )?(?:out|online)|try online|hosted|running online|live (?:app|site|version|link))\b/.test(q)) {
    const asked = namedDocs(question).filter((d) => d.project).map((d) => d.project!);
    const projects = asked.length ? asked : PROFILE.projects;
    const lines = projects.flatMap((p) => (p.links ?? []).filter((l) => l.demo).map((l) => `- ${p.name}: ${l.url}`));
    if (asked.length && !lines.length) {
      return asked.map((p) => `There is no public demo listed for ${p.name}. The repository is https://${p.repo}`).join("\n");
    }
    return `${asked.length ? "Public demo" : "Projects with a public demo"}:\n\n${lines.join("\n")}`;
  }
  if (/\b(hobb\w*|outside (?:of )?work|free time|for fun|personal interests?|something personal)\b/.test(q)) {
    return `Outside work, ${NAME} is ${PROFILE.personalProject}`;
  }
  if (/^(hi|hello|hey)( there)?$/.test(q)) {
    return `Hi! Ask me about ${NAME}'s roles, projects, or skills. For example: which project shows evaluation work?`;
  }
  if (/\b(chat|chatbot|assistant|are you (?:an? )?(?:ai|bot|model))\b/.test(q) && /\b(this|you|site)\b/.test(q) && /\b(how|work|works|built|powered|model|which|what)\b/.test(q)) {
    return `This chat searches ${NAME}'s profile for the roles and projects that match your question. ` +
      `It sends those facts and up to 4 recent exchanges to ${MODEL_NAME} on Cloudflare Workers AI. ` +
      "If that is unavailable, it uses an on-device model or answers from the profile search alone.";
  }
  if (!history.length && /\b(did i ask|my last question|previous question|were we talking|we talk(?:ed)? about)\b/.test(q)) {
    return "There is no earlier conversation in this chat. Which role or project would you like to discuss?";
  }
  return undefined;
}

/** Kept for callers that only need the fixed policy answers. */
export const policyAnswer = (question: string) => directAnswer(question);

/** Below this BM25 score, a match is too weak to answer from. */
const MIN_SCORE = 1.2;

const WORK_HISTORY_TOPICS = new Set([
  "experience",
  "work experience",
  "work experiences",
  "work history",
  "work background",
  "employment history",
  "career history",
  "professional experience",
  "professional background",
  "past roles",
  "previous roles",
]);

export function isWorkHistoryQuestion(question: string): boolean {
  const topic = question
    .toLowerCase()
    .trim()
    .replace(/[.!?]+$/, "")
    .replace(/^please\s+/, "")
    .replace(/^(?:can|could|would) you\s+/, "")
    .replace(/^what (.+) (?:does (?:sanjay|he) have|do you have)$/, "$1")
    .replace(/^(?:tell me about|show me|list|describe|summarize|outline|what (?:are|is|was|were))\s+/, "")
    .replace(/^(?:his|your|sanjay['’]s|dv['’]s|the)\s+/, "")
    .replace(/\s+please$/, "")
    .replace(/\s+and (?:achievements|accomplishments)$/, "")
    .trim();
  return WORK_HISTORY_TOPICS.has(topic);
}

function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

/** The sentences of a document that match the question, or its first ones when none match. */
function pick(doc: Doc, question: string, matched: number, fallback: number): string[] {
  const ranked = rankSentences(doc, question);
  const hits = ranked.filter((s) => s.score > 0).slice(0, matched);
  const chosen = hits.length ? hits : ranked.slice().sort((a, b) => doc.sentences.indexOf(a.text) - doc.sentences.indexOf(b.text)).slice(0, fallback);
  // Keep profile order, so related sentences read in sequence.
  return chosen.map((s) => s.text).sort((a, b) => doc.sentences.indexOf(a) - doc.sentences.indexOf(b));
}

function statusText(doc: Doc): string {
  const p = doc.project!;
  if (p.status === "open-source") return `an open-source project where ${NAME} is an ${p.role?.toLowerCase() ?? "contributor"}`;
  if (p.status === "in-progress") return "an in-progress project";
  if (p.status === "additional") return "an additional portfolio project";
  return "a featured project";
}

function renderOne(doc: Doc, question: string): string {
  switch (doc.kind) {
    case "role": {
      const r = doc.role!;
      const lead = doc.id === "role:0"
        ? `${NAME} currently works as ${r.title} at ${r.company} (${r.dates}, ${r.location}).`
        : `${NAME} worked as ${r.title} at ${r.company} (${r.dates}, ${r.location}).`;
      return [lead, r.context, ...pick(doc, question, 3, 4)].filter(Boolean).join(" ");
    }
    case "project": {
      const p = doc.project!;
      const rest = pick(doc, question, 2, 3).filter((t) => t !== p.description);
      return `${p.name} is ${statusText(doc)}. ${p.description} ${rest.slice(0, 2).join(" ")}`.trim();
    }
    case "basics": {
      const top = pick(doc, question, 1, 0)[0];
      if (top?.startsWith("Location:")) return `${NAME} is ${lowerFirst(PROFILE.location)}.`;
      if (top?.startsWith("Work authorization:"))
        return `${NAME} has ${PROFILE.workAuthorization} and is looking for ${PROFILE.targetRoles.map((t) => t.title).join(", ")} roles.`;
      return `${PROFILE.fullName}, ${PROFILE.headline}. ${PROFILE.location}. ${PROFILE.summary} ${PROFILE.workAuthorization}.`;
    }
    case "career":
      return `${NAME} is looking for these roles:\n\n${PROFILE.targetRoles
        .map((t) => `- ${t.title}: ${t.evidence} Example project: ${t.project}.`).join("\n")}`;
    default:
      return doc.sentences.join(" ");
  }
}

function listItem(doc: Doc, question: string): string {
  if (doc.kind === "role") {
    const best = pick(doc, question, 1, 1)[0];
    return `- ${doc.role!.company} (${doc.role!.title}, ${doc.role!.dates}): ${best}`;
  }
  if (doc.kind === "project") {
    const p = doc.project!;
    const ranked = rankSentences(doc, question);
    const best = ranked[0];
    const desc = ranked.find((s) => s.text === p.description)!;
    return `- ${p.name} [${p.status}]: ${best.score >= 1 && desc.score < best.score * 0.5 ? best.text : p.description}`;
  }
  return `- ${doc.line}`;
}

function featuredProjects(): string {
  const items = DOCS.filter((d) => d.project?.status === "featured").map((d) => `- ${d.line}`);
  return `A few featured projects:\n\n${items.join("\n")}`;
}

function workHistory(): string {
  const items = DOCS.filter((d) => d.kind === "role").map((d) => `- ${d.line}`);
  return `${NAME}'s work experience:\n\n${items.join("\n")}`;
}

/** True when the question names the document itself (its project, repository, or company). */
function names(doc: Doc, question: string): boolean {
  const q = ` ${question.toLowerCase().replace(/[^a-z0-9]+/g, " ")} `;
  const own = [doc.title, doc.project?.repo.split("/").pop()?.replace(/-/g, " "), doc.role?.company.split(/[ (-]/)[0]]
    .filter(Boolean)
    .map((t) => t!.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim());
  return own.some((t) => t.length > 2 && q.includes(` ${t} `));
}

export function answerFromFaq(asked: string, history: Turn[] = []): string {
  const fixed = directAnswer(asked, history);
  if (fixed) return fixed;
  if (isWorkHistoryQuestion(asked)) return workHistory();
  if (/\bprojects?\b/i.test(asked) && !hasSpecificTerms(asked)) return featuredProjects();

  // A follow-up such as "what stack did it use?" searches with the subject of the last turn.
  const question = focusQuery(asked, history);
  if (question !== asked && /\b(stack|technolog\w*|tools|built with|languages)\b/i.test(asked)) {
    const p = mentioned(question)[0]?.project ?? search(question).find((h) => h.doc.project)?.doc.project;
    if (p) return `${p.name} uses ${p.technologies.join(", ")}.`;
  }
  const hits = search(question);
  const top = hits[0];
  const unknown = unknownTerms(asked);
  if (!top || top.score < MIN_SCORE) {
    return unknown.length ? `I could not find "${unknown.join(" ")}" in ${NAME}'s profile. ${FALLBACK.split(". ").slice(1).join(". ")}` : FALLBACK;
  }
  // A word the profile never uses, such as a project it does not hold: say so, then show the closest matches.
  if (unknown.length) {
    const near = hits.filter((h) => h.doc.kind === "project" || h.doc.kind === "role").slice(0, 3);
    if (near.length) {
      return `I could not find "${unknown.join(" ")}" in ${NAME}'s profile. The closest matches:\n\n` +
        near.map((h) => listItem(h.doc, question)).join("\n");
    }
  }

  // A named project or company answers alone.
  const named = hits.find((h) => h.score >= top.score * 0.5 && names(h.doc, question));
  if (named) return renderOne(named.doc, question);

  // Skills: a general question gets every group. A question about one tool names its group and where it was used.
  if (top.doc.kind === "skills") {
    const general = !hasSpecificTerms(question.replace(/\b(?:skills?|stack|tech\w*|tools?|languages?)\b/gi, ""));
    if (general) return `Core stack: ${DOCS.filter((d) => d.kind === "skills").map((d) => d.line).join(". ")}.`;
    const q = new Set(terms(question));
    const found = DOCS.filter((d) => d.kind === "skills")
      .flatMap((d) => d.sentences[0].split(": ")[1].replace(/\.$/, "").split(", ").map((item) => ({ item, group: d.title })))
      .filter(({ item }) => terms(item).some((t) => q.has(t)));
    const used = hits.filter((h) => (h.doc.kind === "role" || h.doc.kind === "project") && h.score >= top.score * 0.3).slice(0, 3);
    const lead = found.length
      ? `${NAME} lists ${[...new Set(found.map((f) => f.item))].join(", ")} under ${[...new Set(found.map((f) => f.group.replace(/ skills$/, "")))].join(" and ")}.`
      : renderOne(top.doc, question);
    return used.length ? `${lead} Where it shows up:\n\n${used.map((h) => listItem(h.doc, question)).join("\n")}` : lead;
  }

  // A "which ..." or plural question asks for a list, so the bar is lower.
  const wantsList = /^\s*which\b|\bprojects\b|\bany\b|\bwhere (?:has|have|did)\b/i.test(question);
  const close: Hit[] = hits.filter(
    (h) => (h.doc.kind === "project" || h.doc.kind === "role") && h.score >= top.score * (wantsList ? 0.3 : 0.6),
  );
  if (close.length >= 2 && (wantsList || top.doc.kind === "project" || top.doc.kind === "role")) {
    const items = close.slice(0, 4).map((h) => listItem(h.doc, question));
    return `Here is what matches in ${NAME}'s profile:\n\n${items.join("\n")}`;
  }
  return renderOne(top.doc, question);
}
