// Offline, last-resort answers. No model and no network: each answer is built
// from the profile documents that match the question best (see retrieve.ts).
// Used when neither Gemini Nano nor Cloudflare Workers AI is reachable.

import { PROFILE } from "./profile.ts";
import { DOCS, hasSpecificTerms, rankSentences, search, terms, unknownTerms, type Doc, type Hit } from "./retrieve.ts";

const NAME = PROFILE.preferredName;

const FALLBACK =
  `I could not find that in ${NAME}'s profile. Offline answers cover his roles, projects, ` +
  "skills, education, work authorization, and contact details. Try asking about one of those.";

const EMAIL = PROFILE.contacts.find((c) => c.label === "email")?.value ?? "";

/**
 * Questions that every backend answers with fixed text from the profile, never with a model.
 * Work authorization is one: a small model can guess wrong, and a wrong answer costs a candidate.
 */
export function policyAnswer(question: string): string | undefined {
  if (/\b(visa|sponsor\w*|h-?1b|green card|citizen\w*|work authori[sz]\w*|authori[sz]ed to work|work permit|opt)\b/i.test(question)) {
    return `${NAME} has ${PROFILE.workAuthorization}. He is happy to discuss sponsorship and timing by email at ${EMAIL}.`;
  }
  return undefined;
}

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
        return `${NAME} has ${PROFILE.workAuthorization} and is looking for ${PROFILE.targetRoles.join(" and ")} roles.`;
      return `${PROFILE.fullName}, ${PROFILE.headline}. ${PROFILE.location}. ${PROFILE.summary} ${PROFILE.workAuthorization}.`;
    }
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

export function answerFromFaq(question: string): string {
  const fixed = policyAnswer(question);
  if (fixed) return fixed;
  if (isWorkHistoryQuestion(question)) return workHistory();
  if (/\bprojects?\b/i.test(question) && !hasSpecificTerms(question)) return featuredProjects();

  const hits = search(question);
  const top = hits[0];
  const unknown = unknownTerms(question);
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
    (h) => (h.doc.kind === "project" || h.doc.kind === "role") && h.score >= top.score * (wantsList ? 0.35 : 0.6),
  );
  if (close.length >= 2 && (wantsList || top.doc.kind === "project" || top.doc.kind === "role")) {
    const items = close.slice(0, 4).map((h) => listItem(h.doc, question));
    return `Here is what matches in ${NAME}'s profile:\n\n${items.join("\n")}`;
  }
  return renderOne(top.doc, question);
}
