// Questions that visitors and recruiters ask, with the facts each answer must hold.
// The offline answers and the live-model prompts both use this retrieval, so these
// tests guard what every backend reads.
import assert from "node:assert/strict";
import test from "node:test";

import { answerFromFaq } from "../src/faq.ts";
import { search } from "../src/retrieve.ts";
import { SYSTEM_PROMPT, userPrompt } from "../src/system-prompt.ts";

const CASES = [
  ["What do you do at Virtual Gold?", [/compliance review/, /Aug 2026 - Present/]],
  ["How does the compliance app decide outcomes?", [/three-valued logic/, /Details missing/]],
  ["Which project shows evaluation work?", [/EvalTrust/, /Performance & Quality Lab/, /60-example golden set/]],
  ["Are you open to relocation?", [/open to work across the US/]],
  ["Where is he based?", [/open to work across the US/]],
  ["How do I contact you?", [/reach\.sdv1708@gmail\.com/]],
  ["Do you need visa sponsorship?", [/OPT/, /happy to discuss sponsorship/]],
  ["Will you need H-1B sponsorship later?", [/OPT/, /reach\.sdv1708@gmail\.com/]],
  ["What's your experience with Kubernetes?", [/IQVIA/, /Kubernetes, Helm/]],
  ["Have you worked with AWS?", [/Connyct/, /Bedrock/]],
  ["What did you build at Connyct?", [/recommendation service/]],
  ["Where did you study?", [/University of Maryland/, /PES University/]],
  ["What is your strongest backend project?", [/Concurrent Reservation API/]],
  ["Tell me about the router that fails closed", [/fails closed/]],
  ["How did you improve extraction accuracy at IQVIA?", [/55% to 95%/]],
  ["how does the post-mortem work?", [/line-addressable evidence/]],
  ["Tell me about yourself", [/applied AI and backend engineer/, /compliance review application/]],
];

test("offline answers hold the facts that match each question", () => {
  for (const [question, facts] of CASES) {
    const answer = answerFromFaq(question);
    for (const fact of facts) assert.match(answer, fact, `${question}\n---\n${answer}`);
  }
});

test("questions about things the profile does not hold say so", () => {
  for (const [question, word] of [
    ["Tell me about the clinical decision support project", "clinical"],
    ["Do you know Rust?", "rust"],
    ["What's the weather like?", "weather"],
  ]) {
    assert.match(answerFromFaq(question), new RegExp(`could not find "${word}"`), question);
  }
});

test("offline answers no longer point to terminal shell commands", () => {
  assert.doesNotMatch(answerFromFaq("What's the weather like?"), /shell commands|\/exit/);
  assert.doesNotMatch(answerFromFaq("What are your skills?"), /\/exit/);
});

test("the dropped clinical project is gone from retrieval", () => {
  assert.ok(search("clinical decision support differential diagnosis").every((h) => !/clinical/i.test(h.doc.title)));
});

test("live models get the retrieved facts for the question, not the whole profile", () => {
  const prompt = userPrompt("How does the compliance app decide outcomes?");
  assert.match(prompt, /three-valued logic/);
  assert.match(prompt, /QUESTION: How does the compliance app decide outcomes\?/);
  assert.ok(SYSTEM_PROMPT.length < 4000, `system prompt is ${SYSTEM_PROMPT.length} characters`);
  assert.ok(prompt.length < 8000, `user prompt is ${prompt.length} characters`);
});

test("work authorization questions get fixed text, never a model guess", async () => {
  const { policyAnswer } = await import("../src/faq.ts");
  for (const q of ["Do you need visa sponsorship?", "Are you authorized to work in the US?", "What is your OPT status?"]) {
    assert.match(policyAnswer(q) ?? "", /US work authorization through OPT/, q);
  }
  assert.equal(policyAnswer("What do you do at Virtual Gold?"), undefined);
});

test("tool questions tell the model which roles and projects name the tool", () => {
  assert.match(userPrompt("Have you worked with AWS?"), /Where the profile names AWS: Connyct - CampusAI\. No other/);
  assert.match(userPrompt("Do you know Kubernetes?"), /Where the profile names Kubernetes: IQVIA/);
  assert.doesNotMatch(userPrompt("What do you do at Virtual Gold?"), /Where the profile names/);
});
