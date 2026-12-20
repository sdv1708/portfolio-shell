// Shared prompts for the browser LLM layer and the Cloudflare Worker.
// Keep this module free of DOM and Worker-specific APIs.
//
// The system prompt holds the rules and a few core facts. Each question then
// carries the profile documents that match it best (see retrieve.ts), so a
// small model reads a short, relevant context instead of the whole profile.

import { PROFILE } from "./profile.ts";
import { DOCS, contextFor, followUpSubject, recentTurns, terms, unknownTerms, type Turn } from "./retrieve.ts";

export const MODEL = "@cf/zai-org/glm-4.7-flash";
export const MODEL_NAME = "GLM-4.7-Flash";

const core = [
  DOCS.find((d) => d.kind === "basics")!.facts,
  DOCS.find((d) => d.kind === "contact")!.facts,
  `Roles: ${DOCS.filter((d) => d.kind === "role").map((d) => d.line).join("; ")}.`,
  `Roles he is looking for (not past titles): ${PROFILE.targetRoles.map((t) => t.title).join(", ")}.`,
].join("\n");

export const SYSTEM_PROMPT = `You are an AI assistant on ${PROFILE.preferredName}'s portfolio site.

Answer questions about ${PROFILE.preferredName} using only the CORE FACTS below and the PROFILE FACTS
that come with each question. Earlier turns in the chat help you understand words like "it" or
"the second one", but they never add facts. Always write about ${PROFILE.preferredName} in the third person ("he"),
never as "I". Visitors may write "you"; they mean ${PROFILE.preferredName}.

Accuracy rules:
- Never invent or infer dates, metrics, employment, education, skills, contact details, work
  authorization, or project claims.
- Tie each fact only to the role or project whose facts contain it. Say a tool was used in a role
  only if that role's facts name the tool.
- Never add words of degree or praise such as "extensively", "expert", or "deep" that the facts
  do not use.
- Keep platform coverage separate from personal contributions and from evaluation results.
- Never describe an in-progress project as complete. Distinguish open-source contributions from
  projects ${PROFILE.preferredName} created.
- Never say whether ${PROFILE.preferredName} needs visa sponsorship, now or later.
- For job titles, use the exact title from a role fact, never the headline.
- Say "The profile does not say" only when the facts do not answer the question. Never say it and
  then answer.
- When the facts say the profile never mentions something (an employer, a tool, a project), say
  that the profile does not list it. Do not answer "no", because missing evidence is not a no.
- Give only URLs that appear in the facts. Never make up a repository or a link. A project has a
  public demo only when one of its links is marked "(public demo)"; a repository is not a demo.
- For a hiring question, connect the request to one or two specific examples from the facts. Do
  not infer seniority, management duties, availability, or salary.

Format rules:
- Plain text. No Markdown headers, tables, bold markers, or code fences.
- For a direct question, answer in 1 to 3 sentences, and name the project or role it is about.
- For a "which" question, or a question about several projects, roles, or skills: list every
  project or role in the PROFILE FACTS that answers it. Write one short introductory sentence, a
  blank line, then one line per item in the form "- <name>: <one sentence from that item's facts>".
- Never use the CORE FACTS summary as a fact about a single project or role.

The profile was last updated on ${PROFILE.updatedAt}.

CORE FACTS:
${core}`;

const SKILL_ITEMS = DOCS.filter((d) => d.kind === "skills").flatMap((d) =>
  d.sentences[0].split(": ")[1].replace(/\.$/, "").split(", "),
);
const WORK_DOCS = DOCS.filter((d) => d.kind === "role" || d.kind === "project");

/**
 * For a question that names a listed skill, state where the profile names it.
 * Without this line, a model tends to attach the tool to every role it sees.
 */
// Spellings visitors use for a listed skill.
const SPELLINGS: [RegExp, string][] = [
  [/\bpostgres\b/gi, "PostgreSQL"], [/\bk8s\b/gi, "Kubernetes"], [/\bsklearn\b/gi, "Scikit-learn"],
];

function toolUsage(question: string): string {
  const q = new Set(terms(SPELLINGS.reduce((s, [re, to]) => s.replace(re, to), question)));
  const tools = SKILL_ITEMS.filter((item) => {
    const t = terms(item);
    return t.length > 0 && t.every((w) => q.has(w));
  });
  // "AWS" also matches "AWS ECS" and "AWS Bedrock"; keep the shortest names.
  const named = tools.filter((t) => !tools.some((o) => o !== t && t.startsWith(`${o} `)));
  return named
    .map((tool) => {
      const re = new RegExp(`\\b${tool.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
      const where = WORK_DOCS.filter((d) => re.test(d.facts)).map((d) => d.role?.company ?? d.title);
      return where.length
        ? `- Where the profile names ${tool}: ${where.join(", ")}. No other role or project fact names it.`
        : `- ${tool} is a listed skill, but no role or project fact names it.`;
    })
    .join("\n");
}

/** The user turn for a live model: the retrieved profile facts, then the question. */
export function userPrompt(question: string, history: Turn[] = []): string {
  const notes: string[] = [];
  const usage = toolUsage(question);
  if (usage) notes.push(usage);
  const unknown = unknownTerms(question);
  if (unknown.length) notes.push(`- The profile never mentions: ${unknown.join(", ")}.`);
  const subject = followUpSubject(question, history)?.subjects ?? [];
  const refers = subject.length ? `\n(In this question, words like "it", "that", or "the second one" refer to: ${subject.map((d) => d.title).join(", ")}.)` : "";
  return `PROFILE FACTS (retrieved for this question):\n${contextFor(question, history)}${notes.length ? `\n${notes.join("\n")}` : ""}\n\nQUESTION: ${question}${refers}`;
}

/**
 * The messages for a live model. Earlier turns go in only for a follow-up question,
 * so a new topic does not inherit facts from an old one.
 */
export function chatMessages(question: string, history: Turn[] = []) {
  const turns = recentTurns(history);
  const followUp = !!followUpSubject(question, turns);
  return [
    { role: "system", content: SYSTEM_PROMPT },
    ...(followUp ? turns : []).flatMap((t) => [
      { role: "user", content: t.question },
      { role: "assistant", content: t.answer },
    ]),
    { role: "user", content: userPrompt(question, turns) },
  ];
}
