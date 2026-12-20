// Questions recruiters ask: fit, unknown facts, timeline, and evidence scope.
import assert from "node:assert/strict";
import test from "node:test";
import { directAnswer, answerFromFaq } from "../src/faq.ts";
import { userPrompt } from "../src/system-prompt.ts";
import { contextFor } from "../src/retrieve.ts";
import { PROFILE } from "../src/profile.ts";

test("job fit questions get the target roles and their evidence", () => {
  for (const q of ["What roles is he suitable for?", "Which positions would suit Sanjay?", "Why should we hire him?"]) {
    const answer = answerFromFaq(q);
    assert.match(answer, /Applied AI Engineer.*Connyct/s, q);
    assert.match(answer, /Backend Engineer.*PostgreSQL/s, q);
    assert.match(answer, /ML Infrastructure Engineer.*evaluation/s, q);
  }
  assert.match(contextFor("Why should we hire him?"), /not past titles/);
});

test("compensation, start date, and immigration facts stay fixed and unknown", () => {
  assert.match(directAnswer("What is his expected salary and when can he join?"), /compensation.*start date/s);
  assert.match(directAnswer("Does he require visa sponsorship in the future?"), /OPT.*discuss sponsorship/s);
});

test("employers that are not in the profile are not confirmed", () => {
  for (const [q, word] of [["What did he work on at Google?", "google"], ["Was he employed by Tesla?", "tesla"]]) {
    assert.match(answerFromFaq(q), new RegExp(`could not find "${word}"`), q);
  }
});

test("education, work at the university, and hobbies have separate evidence", () => {
  assert.match(answerFromFaq("What did he build at UMD?"), /rental/);
  assert.match(answerFromFaq("Where did he study?"), /Smith School/);
  assert.match(answerFromFaq("Tell me something personal about him"), /motorcycle/);
  assert.match(answerFromFaq("What are your hobbies?"), /motorcycle/);
});

test("in-progress projects are listed as in progress", () => {
  const answer = answerFromFaq("Which projects are still in progress?");
  assert.match(answer, /Key-Value Store/);
  assert.match(answer, /GPT from Scratch/);
});

test("all role recommendations point to real projects in the portfolio", () => {
  for (const role of PROFILE.targetRoles) {
    assert.ok(PROFILE.projects.some(p => p.name === role.project), role.project);
  }
});

test("technology questions name only the roles and projects that use the tool", () => {
  const prompt = userPrompt("What did he do with Postgres?");
  assert.match(prompt, /Where the profile names PostgreSQL: .*IQVIA.*Concurrent Reservation API/);
});

test("measured results keep their qualifiers", () => {
  assert.match(answerFromFaq("What measurable impact did he have at IQVIA?"), /approximately 55% to 95%/);
});

test("the chat explains how it works", () => {
  assert.match(directAnswer("How does the chatbot on this site work?"), /Cloudflare Workers AI/);
});

test("demo questions get the real demo links, never a guess", () => {
  assert.match(directAnswer("Does Copilot have a live demo?"), /no public demo listed for Executive Intelligence Copilot/);
  assert.match(directAnswer("Is there a demo of PostMortem AI?"), /postmortem-frontend/);
  assert.match(directAnswer("What is the live site for the reservation API?"), /no public demo listed for Concurrent Reservation API/);
  const answer = directAnswer("Which projects can I try online?");
  assert.match(answer, /Performance & Quality Lab/);
  assert.match(answer, /PostMortem AI/);
  assert.match(answer, /Portfolio Shell/);
  assert.doesNotMatch(answer, /Virtual Gold|Connyct/);
});

test("the model is told what the profile never mentions and what a follow-up refers to", () => {
  assert.match(userPrompt("Was he employed by Tesla?"), /never mentions: tesla/);
  const history = [{ question: "Which projects are in progress?", answer: "- GPT from Scratch\n- Distributed Key-Value Store" }];
  assert.match(userPrompt("Tell me more about the second one", history), /refer to: Distributed Key-Value Store\.\)/);
});
