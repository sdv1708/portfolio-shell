import { PROFILE } from "./profile.ts";
import {
  contact, education, normalize, projectSummary, RAG_DEFINITION,
  mentionsRag, ragUsage, retrieve, skills, workSummary, type Turn,
} from "./retrieval.ts";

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

// Answer simple facts exactly, even if the inference provider is unavailable.
// Compound questions still go through retrieval and generation.
export function directAnswer(question: string, history: Turn[] = []): string | undefined {
  const q = normalize(question);
  if (!history.length && /\b(talked about|discussed|did i ask|my last question|previous question|our last|were we talking|we talk about)\b/.test(q)) {
    return "There’s no earlier conversation in this chat. Which role or project would you like to discuss?";
  }
  const previous = history.at(-1);
  const afterRag = previous && previous.answer.startsWith(RAG_DEFINITION);
  if ((mentionsRag(q) || afterRag) &&
      /^(?:and )?(?:where|how|when|in which projects?) (?:has |did |does |do |have )?(?:he|sanjay|you) (?:use|used|apply|applied|implement|implemented) (?:rag|it|that|this)(?: in (?:his |your )?(?:projects|work))?$/.test(q)) {
    return "Two examples from Sanjay’s work:\n\n" + ragUsage;
  }
  if (/^(?:(?:can you |could you |please )*(?:what (?:is|s|does|do) |whats |define |expand |explain |tell me |give me |meaning of )?(?:the )?(?:full ?form (?:of |for )?|meaning of |acronym )?(?:rag|retrieval augmented generation)(?: (?:stand for|stands for|mean|means|meaning|full ?form|expansion|in ai|in simple terms|please))?)$/.test(q)) {
    return RAG_DEFINITION;
  }
  if (/^(?:(?:what is|what s|whats|where does|where is|who employs) )?(?:(?:his|your|he|sanjay s|sanjay) )?(?:current (?:role|job|employer)|work now|work currently|currently work|working now|currently working)$/.test(q)) {
    return retrieve("current role").matches[0]?.text;
  }
  if (/^(?:(?:what is|what s|whats|show me) )?(?:(?:his|your|sanjay s) )?(?:contact(?: info| details)?|email(?: address)?|linkedin|github)$/.test(q)) return contact;
  if (/^(?:(?:what is|what s|whats|tell me about) )?(?:(?:his|your|sanjay s) )?(?:education|educational background|degrees?)$/.test(q)) return education;
  return undefined;
}

export function answerFromFaq(question: string, history: Turn[] = []): string {
  const direct = directAnswer(question, history);
  if (direct) return direct;
  const q = normalize(question);
  if (isWorkHistoryQuestion(question)) return workSummary;
  const { matches, focused } = retrieve(question, history);
  const top = matches[0];
  if (/\b(salary|compensation|phone|address at home|birthday|religion)\b/.test(q)) {
    return "That information isn’t listed in Sanjay’s portfolio.";
  }
  if (focused && top) {
    if (top.project) {
      const p = top.project;
      if (/\b(stack|technologies|languages|tools)\b/.test(q)) return p.name + " uses " + p.technologies.join(", ") + ".";
      if (/\b(github|repo|repository|links?|demo)\b/.test(q)) {
        return [p.name, "https://" + p.repo, ...(p.links ?? []).map(l => l.url)].join("\n");
      }
      return `${p.name} [${p.status}] ${p.role ?? ""}\n${p.description} ${p.highlights.slice(0, 2).join(" ")}`;
    }
    return top.text;
  }
  if (mentionsRag(q)) return RAG_DEFINITION + "\n\n" + ragUsage;
  if (/\b(education|degree|study|studied|school|university|umd|masters?|graduated?)\b/.test(q)) return education;
  if (/\b(contact|email|reach|linkedin|github|hire)\b/.test(q)) return contact;
  if (/\b(visa|opt|sponsor|sponsorship|authorization|work permit)\b/.test(q)) return PROFILE.workAuthorization;
  if (/\b(skills?|stack|technologies|tech|languages|tools)\b/.test(q)) return skills;
  if (/\b(projects?|built)\b/.test(q)) {
    if (/\ball\b/.test(q)) return projectSummary;
    return "A few featured projects:\n\n" + projectSummary.split("\n")
      .filter(line => line.includes("[featured]")).join("\n");
  }
  if (top) return top.text;
  if (/\b(experience|career|years|how long|employers?|jobs?|roles?)\b/.test(q)) return workSummary;
  if (/\b(location|based|city|live|located)\b/.test(q)) return PROFILE.location;
  if (/\b(who is sanjay|who are you|about sanjay|bio|yourself)\b/.test(q)) {
    return `${PROFILE.fullName} — ${PROFILE.headline} based in ${PROFILE.location}. ${PROFILE.summary}`;
  }
  return "I couldn’t find that in Sanjay’s profile. Try a project name, company, or skill.";
}
