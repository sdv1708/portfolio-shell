import assert from "node:assert/strict";
import test from "node:test";
import { directAnswer, answerFromFaq } from "../src/faq.ts";
import { chatMessages } from "../src/system-prompt.ts";
import { retrieve } from "../src/retrieval.ts";
import { PROFILE } from "../src/profile.ts";

test("job fit uses evidence, not the employment timeline", () => {
  for (const q of [
    "what roles is he suitable for ?", "Which positions would suit Sanjay?",
    "Which jobs are a good fit?", "What roles should he apply for?",
    "What teams would he thrive on?", "Why should we hire him?",
  ]) {
    const answer = directAnswer(q);
    assert.match(answer, /Applied AI Engineer.*Connyct/s, q);
    assert.match(answer, /Backend Engineer.*PostgreSQL/s, q);
    assert.match(answer, /ML Infrastructure Engineer.*evaluation/s, q);
    assert.doesNotMatch(answer, /intern|verified profile/i, q);
    assert.equal(answerFromFaq(q), answer);
  }
  assert.match(answerFromFaq("previous roles"), /Intern/);
  assert.match(directAnswer("What jobs is he looking for?"), /open to/);
  assert.doesNotMatch(retrieve("Is he a fit for a senior backend engineer role?").evidence, /Software Engineer Intern/);
});

test("follow-ups resolve a recommendation and its code example", () => {
  const history = [];
  const ask = question => {
    const answer = directAnswer(question, history);
    history.push({ question, answer });
    return answer;
  };
  ask("what roles is he suitable for ?");
  assert.match(ask("Which one is the strongest and why?"), /Applied AI Engineer.*Connyct.*Virtual Gold/);
  assert.match(ask("Which project should I look at for that?"), /Executive Intelligence Copilot/);
  assert.match(ask("Why should we hire him for backend?"), /IQVIA.*FastAPI/);
  assert.match(ask("What project demonstrates that?"), /Concurrent Reservation API/);
});

test("strengths, management and unsupported specialties stay distinct", () => {
  assert.match(directAnswer("What are his strongest skills? Give examples."), /Connyct.*IQVIA/s);
  assert.match(directAnswer("Is he a good fit for a senior engineering manager role?"), /technical ownership.*direct reports/);
  assert.equal(directAnswer("Is he a good fit for mobile app development?"), undefined);
  assert.match(directAnswer("What has he done with Rust or Go?"), /can’t verify/);
});

test("missing employment, compensation and immigration facts remain unknown", () => {
  for (const q of ["What did he work on at Google?", "Was he employed by Tesla?", "What was his role at Apple?"]) {
    assert.match(directAnswer(q), /can’t verify/, q);
  }
  assert.match(directAnswer("What is his expected salary and when can he join?"), /compensation.*start date/);
  assert.match(directAnswer("Does he require visa sponsorship in the future?"), /OPT.*aren’t specified/);
});

test("work timeline handles concurrent roles and earlier employers", () => {
  const past = directAnswer("Where did he work before Virtual Gold?");
  assert.match(past, /Connyct.*Maryland.*IQVIA/s);
  assert.doesNotMatch(past, /Virtual Gold/);
  assert.match(directAnswer("How many years of experience does he have?"), /3 years and 9 months.*Overlapping/);
  assert.equal(directAnswer("How many years of experience does he have with Python?"), undefined);
});

test("education, work at the university and hobbies have separate evidence", () => {
  const work = retrieve("What did he build at UMD?").evidence;
  assert.match(work, /rental portal/);
  assert.doesNotMatch(work, /Smith School/);
  const school = retrieve("Where did he study at UMD?").evidence;
  assert.match(school, /Smith School/);
  assert.doesNotMatch(school, /rental portal/);
  assert.match(directAnswer("Tell me something personal about him"), /motorcycle/);
});

test("demos and in-progress projects are explicit catalog data", () => {
  const demos = directAnswer("Which projects can I try online?");
  assert.match(demos, /Performance & Quality Lab.*PostMortem AI.*Portfolio Shell/s);
  assert.doesNotMatch(demos, /Overrun Advisor|Reservation API|Copilot/);
  assert.match(directAnswer("What does he actually have running in production?"), /doesn’t establish production use/);
  assert.match(directAnswer("Does Copilot have a live demo?"), /no public demo/);
  assert.match(directAnswer("Which project is still in progress?"), /Key-Value Store.*GPT from Scratch/s);
  assert.match(directAnswer("How does the chatbot on this site work?"), /Cloudflare Workers AI/);
});

test("ordinal follow-ups respect the answer order, not the profile order", () => {
  const history = [{question: "Pick three projects", answer: "Supply OS, PostMortem AI, and Performance & Quality Lab."}];
  for (const [word, name] of [["first", "Supply OS"], ["second", "PostMortem AI"], ["third", "Performance & Quality Lab"]]) {
    assert.equal(retrieve("Tell me about the " + word + " one", history).matches[0].project.name, name);
  }
  const records = chatMessages("What exactly did he contribute?", [{question:"Did he create EvalTrust?",answer:"He contributed."}]);
  assert.match(records[0].content, /PR #77/);
  assert.match(records[0].content, /PR #62/);
});

test("all role recommendations point to real projects in the portfolio", () => {
  for (const role of PROFILE.targetRoles) {
    assert.ok(PROFILE.projects.some(p => p.name === role.project), role.project);
  }
});

test("technology questions do not merge unrelated systems at the same employer", () => {
  const postgres = directAnswer("What did he do with Postgres?");
  assert.match(postgres, /IQVIA.*payment records/);
  assert.match(postgres, /Concurrent Reservation API.*locks/);
  assert.doesNotMatch(postgres, /regulatory|Elasticsearch/i);
  const es = directAnswer("How did he use Elasticsearch at IQVIA?");
  assert.match(es, /search and export/);
  assert.doesNotMatch(es, /payment records|Bedrock/);
});

test("measured results retain qualifiers and exclude employer platform totals", () => {
  const impact = directAnswer("What measurable impact did he have at IQVIA?");
  assert.match(impact, /approximately 55% to 95%/);
  assert.match(impact, /30% of tested documents/);
  assert.match(impact, /Observed throughput reached/);
  assert.doesNotMatch(impact, /350K|increased throughput/);
});
