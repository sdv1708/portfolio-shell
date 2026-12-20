// Sends questions to a local Worker (npx wrangler dev --port 8787) and prints each streamed answer.
// Usage: node scripts/ask-worker.mjs ["question" ...]
const QS = process.argv.slice(2).length ? process.argv.slice(2) : [
  "What do you do at Virtual Gold?",
  "How does the compliance app decide outcomes?",
  "Which project shows evaluation work?",
  "Are you open to relocation?",
  "How do I contact you?",
  "Do you need visa sponsorship?",
  "What's your experience with Kubernetes?",
  "Have you worked with AWS?",
  "What is your strongest backend project?",
  "Tell me about the router that fails closed",
  "How did you improve extraction accuracy at IQVIA?",
  "Tell me about the clinical decision support project",
  "Do you know Rust?",
  "Is the distributed KV store finished?",
];
for (const q of QS) {
  const t0 = Date.now();
  const res = await fetch("http://127.0.0.1:8787/api/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message: q }) });
  let text = "", buf = "";
  const dec = new TextDecoder();
  for await (const chunk of res.body) {
    buf += dec.decode(chunk, { stream: true });
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (data === "[DONE]") continue;
      try { const j = JSON.parse(data); text += j.choices?.[0]?.delta?.content ?? j.response ?? ""; } catch {}
    }
  }
  console.log(`\n### ${q}  (${res.status}, ${((Date.now() - t0) / 1000).toFixed(1)} s)\n${text.trim()}`);
}
