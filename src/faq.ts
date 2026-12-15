import { careerAnswer, experienceDuration } from "./career.ts";
import { MODEL_NAME } from "./system-prompt.ts";
import { introduction, PROFILE } from "./profile.ts";
import {
  contact, education, evidenceAnswer, normalize, projectSummary, RAG_DEFINITION,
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

// Treat unconfirmed details as unknown even when a question assumes them.
// This also keeps the local and offline paths from inferring them from job titles.
function personalFacts(q: string): string | undefined {
  const answers: string[] = [];
  if (/\b(visa|sponsor\w*|opt|work authorization|work permit|authorized to work|h1b|h 1b|citizenship)\b/.test(q) && !q.includes("opt in")) {
    answers.push(`Sanjay lists ${PROFILE.workAuthorization}. Future sponsorship needs and authorization dates aren’t specified.`);
  }
  if (/\b(salary|compensation|pay expectations|pay range|hourly rate)\b/.test(q)) {
    answers.push("Sanjay hasn’t published compensation expectations.");
  }
  if (/\b(start date|join date|notice period|when (?:can|could|would) (?:he|sanjay|you) (?:join|start)|available to start)\b/.test(q)) {
    answers.push("His earliest start date isn’t listed.");
  }
  if (answers.length) return answers.join(" ") + " You can confirm with him at " +
    PROFILE.contacts.find(c => c.label === "email")?.value + ".";
  if (/\b(hobbies|personal interests|something personal|free time|for fun|outside (?:of )?work|motorcycle)\b/.test(q)) {
    return "Outside work, Sanjay is " + PROFILE.personalProject;
  }
}

function projectAvailability(q: string, history: Turn[]): string | undefined {
  if (!/\b(demos?|live links?|try online|try out|hosted|running online|deployed|in production|in progress|unfinished|live projects?|projects? (?:are |is )?live)\b/.test(q)) return;
  const { focused, matches } = retrieve(q, history);
  const projects = focused ? matches.flatMap(e => e.project ? [e.project] : []) : PROFILE.projects;
  if (!projects.length || (focused && !/\b(demo|live|production|hosted|deployed|try)\b/.test(q))) return;
  if (/\b(in progress|unfinished)\b/.test(q)) {
    if (focused) return;
    return "Work in progress:\n\n" + projects.filter(p => p.status === "in-progress")
      .map(p => `- ${p.name} — ${p.highlights.at(-1)}`).join("\n");
  }
  const demos = projects.flatMap(p => (p.links ?? []).filter(link => link.demo)
    .map(link => `- ${p.name} — ${link.url}`));
  if (!demos.length) return `There’s no public demo listed for ${projects[0].name}. The repository is https://${projects[0].repo}`;
  const note = /\b(production|deployed)\b/.test(q)
    ? "These are public deployments. The portfolio doesn’t establish production use by customers."
    : "Here are the public demos listed in the portfolio.";
  return note + "\n\n" + demos.join("\n");
}

// Answer simple facts exactly, even if the inference provider is unavailable.
// Compound questions still go through retrieval and generation.
export function directAnswer(question: string, history: Turn[] = []): string | undefined {
  const q = normalize(question);
  if (/^(?:whoami|who is sanjay|tell me about sanjay|introduce sanjay|who are you|tell me about yourself|bio)$/.test(q)) {
    return introduction("third");
  }
  if (!history.length && /\b(talked about|discussed|did i ask|my last question|previous question|our last|were we talking|we talk about)\b/.test(q)) {
    return "There’s no earlier conversation in this chat. Which role or project would you like to discuss?";
  }
  const previous = history.at(-1);
  const known = personalFacts(q) ?? projectAvailability(q, history) ??
    careerAnswer(q, previous && normalize(previous.question), previous && normalize(previous.answer));
  if (known) return known;
  const facts = evidenceAnswer(q, history);
  if (facts) return facts;
  if (/\b(years? of (?:professional |work |total )?experience|total (?:work )?experience|how long has he (?:been working|worked))\b/.test(q) &&
      !/\b(with|in|at|using|as|since)\b/.test(q)) return experienceDuration();
  if (/^(hi|hello|hey)( there)?$/.test(q)) {
    return "Hi! I can tell you about Sanjay’s work. Try asking which roles suit him or how he’s used AI.";
  }
  if (/\b(work(?:ed|ing)? (?:on )?(?:at|for)|employed by|(?:job|role|build|built|do|did|intern|interned|internship|experience|time) at|before|prior to)\b/.test(q)) {
    const { matches, focused } = retrieve(q);
    if (!focused && !/\b(before|prior to|where|what companies|which companies|what employers|which employers|there|here|this company)\b/.test(q) &&
        !/\b(work|worked|working) (?:for|at)$/.test(q)) {
      return "I can’t verify that employer from Sanjay’s work history. His listed employers are " +
        PROFILE.experience.map(r => r.company).join(", ") + ".";
    }
    if (focused && matches[0]?.role && /\b(before|prior to)\b/.test(q) && /\b(work|worked|employed|roles?|jobs?|companies|employers?|career)\b/.test(q)) {
      const index = PROFILE.experience.findIndex(r => r === matches[0].role);
      if (index >= 0 && index < PROFILE.experience.length - 1) {
        return PROFILE.experience.slice(index + 1)
          .map(r => `- ${r.company} — ${r.title} (${r.dates})`).join("\n");
      }
    }
  }
  if (/\b(chatbot|this chat|portfolio assistant)\b/.test(q) && /\b(work|works|built|build|powered|how|model|stack)\b/.test(q)) {
    return "This chat searches Sanjay’s portfolio for relevant roles and projects. It answers common factual questions directly. " +
      "For other questions it sends selected evidence and up to four recent exchanges to " + MODEL_NAME +
      " on Cloudflare Workers AI. If inference fails, it falls back to local profile search.";
  }
  if (/\b(what (?:has|have|did)|does|has|have|did|can)\b/.test(q) &&
      /\b(he|sanjay|you)\b/.test(q) && !retrieve(q, history).evidence &&
      /\b(used?|using|know|code|built|with|worked|experience|created?|worked on|join|joined|employed|achieved?|invented?)\b/.test(q)) {
    return "I can’t verify that from Sanjay’s portfolio. Try asking about a listed skill, project, or employer.";
  }
  if (/^(?:how (?:can|do) i (?:contact|reach|hire|get in touch with) (?:him|you|sanjay)|contact (?:him|sanjay))$/.test(q)) {
    return "Email " + PROFILE.contacts.find(c => c.label === "email")?.value +
      " or reach Sanjay on LinkedIn at " + PROFILE.contacts.find(c => c.label === "linkedin")?.href;
  }
  const afterRag = previous && previous.answer.startsWith(RAG_DEFINITION);
  if ((mentionsRag(q) || afterRag) &&
      /^(?:and )?(?:where|how|when|in which projects?) (?:has |did |does |do |have )?(?:he|sanjay|you) (?:use|used|apply|applied|implement|implemented) (?:rag|it|that|this)(?: in (?:his |your )?(?:projects|work))?$/.test(q)) {
    return "Two examples from Sanjay’s work:\n\n" + ragUsage;
  }
  if (/^(?:(?:can you |could you |please )*(?:what (?:is|s|does|do) |whats |define |expand |explain |tell me |give me |meaning of )?(?:the )?(?:full ?form (?:of |for )?|meaning of |acronym )?(?:rag|retrieval augmented generation)(?: (?:stand for|stands for|mean|means|meaning|full ?form|expansion|in ai|in simple terms|please))?)$/.test(q)) {
    return RAG_DEFINITION;
  }
  if (/^(?:(?:what is|what s|whats|where does|where is|who employs) )?(?:(?:his|your|he|sanjay s|sanjay) )?(?:current (?:role|job|employer)|work now|work currently|currently work|working now|currently working)$/.test(q)) {
    const current = PROFILE.experience.find(r => r.dates.endsWith("Present"));
    if (current) return `${current.title} at ${current.company} (${current.dates}, ${current.location}).\n\n${current.achievements[0]}`;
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
  if (/\b(phone|address at home|birthday|religion)\b/.test(q)) {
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
    return introduction("third");
  }
  return "I couldn’t find that in Sanjay’s profile. Try a project name, company, or skill.";
}
