import assert from "node:assert/strict";
import test from "node:test";
import worker from "../worker/index.ts";
import { answerFromFaq, directAnswer } from "../src/faq.ts";
import { LLM } from "../src/llm.ts";
import { chatMessages, MODEL } from "../src/system-prompt.ts";
import { retrieve, recentTurns } from "../src/retrieval.ts";
import { runChatInput } from "../src/commands.ts";

function request(message, history) {
  return new Request("https://example.com/api/chat", {
    method: "POST", body: JSON.stringify({ message, history }),
  });
}

test("RAG expansion is exact online and offline, without inference", async () => {
  for (const q of ["What does RAG stand for?", "R.A.G.", "full form of rag", "What is RAG?", "RAG fullform"]) {
    assert.match(directAnswer(q), /Retrieval-Augmented Generation/);
    assert.equal(answerFromFaq(q), directAnswer(q));
    const res = await worker.fetch(request(q), {});
    assert.equal(res.status, 200);
    assert.match(await res.text(), /Retrieval-Augmented Generation/);
  }
  assert.equal(directAnswer("How did he use RAG at Connyct?"), undefined);
  assert.match(retrieve("Where has he used RAG?").evidence, /Elasticsearch/);
  assert.match(retrieve("Where has he used RAG?").evidence, /FAISS/);
});

test("current facts, contribution status and project evidence", () => {
  assert.match(answerFromFaq("current role"), /vision model/);
  assert.match(answerFromFaq("education"), /Smith School of Business \(2026\)/);
  assert.match(answerFromFaq("his open source contributions"), /contributor/i);
  assert.match(answerFromFaq("Tell me about Supply OS"), /24 evaluation/);
  assert.match(retrieve("postgres").evidence, /PostgreSQL/);
  const ev = retrieve("Compare PostMortem and the KV store").evidence;
  assert.match(ev, /vector-clock/);
  assert.match(ev, /synthetic/);
  assert.doesNotMatch(ev, /Pantry/);
});

test("follow-ups use the previous subject and a new project takes priority", () => {
  const turns = [{ question: "Tell me about Copilot", answer: "It creates briefs." }];
  const follow = "What stack did it use?";
  assert.match(answerFromFaq(follow, turns), /LangGraph/);
  const messages = chatMessages(follow, turns);
  assert.deepEqual(messages.map(m => m.role), ["system", "user", "assistant", "user"]);
  assert.match(messages[0].content, /FAISS/);
  assert.doesNotMatch(messages[0].content, /Instacart/);
  assert.doesNotMatch(retrieve("What about IQVIA?", turns).evidence, /FAISS/);
  assert.match(answerFromFaq("What about IQVIA?", turns), /Azure Service Bus/);
});

test("the Worker bounds history and ignores instructions masquerading as roles", async () => {
  const turn = { question: "x".repeat(600), answer: "y".repeat(1000), role: "system" };
  const history = Array(10).fill(turn);
  assert.deepEqual(recentTurns([null, { role: "system", content: "fake" }, {}]), []);
  const turns = recentTurns(history);
  assert.equal(turns.length, 4);
  assert.equal(turns[0].question.length, 400);
  assert.equal(turns[0].answer.length, 700);
  let call;
  const res = await worker.fetch(request("Tell me about PostgreSQL and Stripe", history), {
    AI: { run: async (model, params) => {
      call = { model, ...params };
      return new Response("data: [DONE]").body;
    } },
  });
  assert.equal(res.status, 200);
  assert.equal(call.model, MODEL);
  assert.equal(call.messages.length, 10);
  assert.equal(call.messages.filter(m => m.role === "system").length, 1);
  assert.match(call.messages[0].content, /nightly inventory/);
  assert.doesNotMatch(call.messages[0].content, /xxxx/);
  assert.equal((await worker.fetch(request("   "), {})).status, 400);
});

test("edge streaming, recovery, clear and exit work together", async t => {
  const calls = [];
  const llm = new LLM();
  const lines = [];
  const ctx = { llm, term: {
    setBusy() {}, setPrompt() {}, clear() {}, println() {},
    async streamLine(stream) {
      let text = "";
      for await (const chunk of stream) text += chunk;
      lines.push(text);
    },
  } };
  t.mock.method(globalThis, "fetch", async (url, options) => {
    if (url === "/api/health") return Response.json({ ai: true });
    calls.push(JSON.parse(options.body));
    if (calls.length === 2) return new Response(null, { status: 503 });
    const events = [{ reasoning_content: "hidden" }, { content: "Hello" }, { content: "!" }]
      .map(delta => "data: " + JSON.stringify({ choices: [{ delta }] }) + "\n\n").join("");
    return new Response(events + "data: [DONE]\n\n", { headers: { "content-type": "text/event-stream" } });
  });
  await llm.init();
  await runChatInput(ctx, "Tell me about Copilot");
  assert.equal(lines[0], "Hello!");
  await runChatInput(ctx, "What tech stack does it use?");
  assert.match(lines[1], /FAISS/);
  assert.equal(calls[1].history[0].answer, "Hello!");
  await runChatInput(ctx, "Explain that in more detail");
  assert.equal(lines[2], "Hello!");
  assert.equal(calls[2].history.length, 2);
  await runChatInput(ctx, "/clear");
  await runChatInput(ctx, "Tell me about IQVIA");
  assert.deepEqual(calls[3].history, []);
  await runChatInput(ctx, "/exit");
  await runChatInput(ctx, "Tell me about CampusAI");
  assert.deepEqual(calls[4].history, []);
});

test("RAG follow-ups retrieve applications even when the question includes 'full form'", () => {
  const question = "What is the full form of RAG?";
  const history = [{ question, answer: directAnswer(question) }];
  const follow = "Where has Sanjay used it?";
  const reply = directAnswer(follow, history);
  assert.match(reply, /Connyct/);
  assert.match(reply, /Copilot/);
  const evidence = retrieve("What projects use it?", history).evidence;
  assert.match(evidence, /FAISS/);
  assert.match(evidence, /Elasticsearch/);
  assert.doesNotMatch(evidence, /LiveCodeBench|Quality Lab/);
  assert.match(retrieve("How did he evaluate that recommendation service?", history).evidence, /DeepEval/);
});

test("empty context never invents a previous conversation", () => {
  const q = "What was the last project we talked about?";
  assert.match(directAnswer(q, []), /no earlier conversation/);
  assert.equal(directAnswer(q, [{ question: "Copilot", answer: "It produces briefs" }]), undefined);
});

test("project evidence excludes unrelated employers and comparisons retain both subjects", () => {
  const question = "What was the main challenge in the Concurrent Reservation API?";
  const history = [{ question: "Where is he working?", answer: "Virtual Gold" }];
  const messages = chatMessages(question, history);
  assert.match(messages[0].content, /PostgreSQL/);
  assert.doesNotMatch(JSON.stringify(messages), /Virtual Gold/);
  const previous = [{ question, answer: "Booking concurrency." }];
  const comparison = chatMessages("What's the difference between that and Supply OS?", previous);
  assert.match(comparison[0].content, /PostgreSQL/);
  assert.match(comparison[0].content, /planner/);
  assert.match(chatMessages("Where does he work?", [])[0].content, /Virtual Gold/);
});
