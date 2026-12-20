// The portfolio page: renders src/profile.ts through content.ts, plays the line
// figures, and runs the Ask panel on the same chat chain as the Worker (src/llm.ts).

import "./site.css";
import { FORCE_MOTION, mountFigure, type FigureHandle, type StepReader } from "./figures.js";
import { mountVg } from "./vg-figures.js";
import {
  CATEGORIES, EARLIER, EMAIL, FEATURED, GITHUB, IN_PROGRESS, KNOWN_URLS, LINKEDIN, ROLES, SINCE, SKILLS,
  type ProjectCard,
} from "./content.ts";
import { PROFILE } from "../profile.ts";
import { LLM, type BackendKind } from "../llm.ts";

if (FORCE_MOTION) document.documentElement.classList.add("motion-full");
const reduce = !FORCE_MOTION && matchMedia("(prefers-reduced-motion: reduce)").matches;
const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
if (isMac) document.querySelectorAll(".mod").forEach((m) => (m.textContent = "⌘"));

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const pad = (n: number) => String(n).padStart(2, "0");
const esc = (t: string) =>
  t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const ticks = (el: Element, k: number, n: number) => {
  el.innerHTML = Array.from({ length: n }, (_, j) => `<i class="${j === k ? "on" : ""}"></i>`).join("");
};
const plateRead = (plate: Element): StepReader => (cap, k, n) => {
  plate.querySelector(".cap")!.textContent = cap;
  ticks(plate.querySelector(".steps")!, k, n);
};

// One pastel per kind of work. The chip, the metric, the step ticks, and the figure's bright lines share it.
const tint = (p: ProjectCard) => {
  const c = p.category ? CATEGORIES[p.category].color : "yellow";
  return `--c:var(--${c});--c-ink:var(--${c}-ink);--hairline-hi:var(--${c})`;
};
const chip = (p: ProjectCard) => (p.category ? `<span class="chip" style="${tint(p)}">${CATEGORIES[p.category].label}</span>` : "");
const techList = (items: string[]) => `<div class="tech">${items.map((t) => `<span>${esc(t)}</span>`).join("")}</div>`;
const points = (items: string[]) => `<ul class="points">${items.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>`;
const ext = (url: string, label: string) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`;

// ---------------------------------------------------------------- hero and contact

document.querySelectorAll<HTMLAnchorElement>("[data-mail]").forEach((a) => {
  a.href = `mailto:${EMAIL}`;
  if (!a.textContent?.trim()) a.textContent = EMAIL;
});
$("facts").innerHTML = [
  ["Anywhere in the US", "Open to work"],
  [`Since ${SINCE}`, `${PROFILE.experience.length} engineering roles`],
  ["OPT", "US work authorization"],
].map(([b, t]) => `<div><b>${esc(b)}</b>${esc(t)}</div>`).join("");
$("meta").innerHTML = [
  GITHUB && `<a href="${esc(GITHUB)}" target="_blank" rel="noopener noreferrer">GitHub</a>`,
  LINKEDIN && `<a href="${esc(LINKEDIN)}" target="_blank" rel="noopener noreferrer">LinkedIn</a>`,
  `<span>${esc(PROFILE.location)}</span>`,
  `<span>${esc(PROFILE.workAuthorization)}</span>`,
  `<a class="alt" href="./terminal.html">Terminal version</a>`,
].filter(Boolean).join("");

// Headline: words fade in from a blur, one after another.
let word = 0;
const wrapWords = (node: Node) => {
  for (const n of [...node.childNodes]) {
    if (n.nodeType !== Node.TEXT_NODE) { wrapWords(n); continue; }
    const frag = document.createDocumentFragment();
    (n.textContent ?? "").split(/(\s+)/).forEach((t) => {
      if (!t.trim()) return frag.append(t);
      const s = document.createElement("span");
      s.className = "w";
      s.textContent = t;
      s.style.animationDelay = `${word++ * 70}ms`;
      frag.append(s);
    });
    n.replaceWith(frag);
  }
};
wrapWords($("h1"));

const heroPlate = document.querySelector(".hero .plate")!;
mountVg(heroPlate.querySelector(".fig")!, "packet", plateRead(heroPlate));

// ---------------------------------------------------------------- featured work

$("legend").innerHTML = Object.values(CATEGORIES)
  .map((k) => `<span class="chip" style="--c:var(--${k.color});--c-ink:var(--${k.color}-ink)">${k.label}</span>`).join("");

// On a narrow screen each project carries its own figure. On a wide one, a sticky stage follows the scroll.
const compact = matchMedia("(max-width: 960px)").matches;
const stage = $("stage"), slides = $("slides");
const stageCap = $("stage-cap"), stageSteps = $("stage-steps"), stageCount = $("stage-count");
let active = 0;
const handles: (FigureHandle | undefined)[] = [];
if (!compact) FEATURED.forEach((p, k) => {
  const s = document.createElement("div");
  s.className = "slide" + (k === 0 ? " on" : "");
  s.innerHTML = p.figure
    ? `<div class="fig" style="${tint(p)}" aria-label="How ${esc(p.name)} works"></div>`
    : `<div class="placeholder">${esc(p.name)}</div>`;
  slides.append(s);
  if (!p.figure) return;
  handles[k] = mountFigure(s.firstElementChild!, p.figure, (cap, j, n) => {
    if (k === active) { stageCap.textContent = cap; ticks(stageSteps, j, n); }
    Object.assign(s.dataset, { cap, j: String(j), n: String(n) });
  });
});

const metric = (p: ProjectCard) => {
  const m = p.metric;
  if (!m) return "";
  const start = reduce ? m.value.toFixed(m.decimals) : (0).toFixed(m.decimals);
  return `<div class="metric"><span class="n" data-count="${m.value}" data-decimals="${m.decimals}" data-suffix="${esc(m.suffix)}">${start}${esc(m.suffix)}</span><span>${esc(m.label)}</span></div>`;
};
const chapters = $("chapters");
chapters.innerHTML = FEATURED.map((p, k) => `
  <article class="chapter ${k === 0 ? "on" : ""}" data-k="${k}" style="${tint(p)}">
    <span class="no">${pad(k + 1)} ${chip(p)} ${p.status === "open-source" ? `<span class="chip quiet">Open source</span>` : ""}</span>
    <h3>${esc(p.name)}</h3>
    <p>${esc(p.line)}</p>
    ${metric(p)}
    ${points(p.points)}
    ${techList(p.tech)}
    <div class="go">${p.links.map((l) => ext(l.url, l.label)).join("")}</div>
  </article>`).join("");

const slideEls = [...slides.children] as HTMLElement[];
const arts = [...chapters.children] as HTMLElement[];
if (compact) {
  stage.hidden = true;
  arts.forEach((a, k) => {
    const p = FEATURED[k];
    a.classList.add("on");
    if (!p.figure) return;
    const plate = document.createElement("figure");
    plate.className = "plate cfig";
    plate.innerHTML = `<div class="fig" aria-label="How ${esc(p.name)} works"></div><figcaption class="foot"><span class="cap">&nbsp;</span><span class="steps"></span></figcaption>`;
    a.querySelector(".no")!.after(plate);
    mountFigure(plate.querySelector(".fig")!, p.figure, plateRead(plate));
  });
}
const activate = (k: number) => {
  if (k !== active) handles[k]?.restart();
  active = k;
  arts.forEach((a, j) => a.classList.toggle("on", j === k));
  slideEls.forEach((s, j) => s.classList.toggle("on", j === k));
  stage.style.cssText = tint(FEATURED[k]);
  const s = slideEls[k];
  stageCap.textContent = s.dataset.cap ?? " ";
  ticks(stageSteps, Number(s.dataset.j ?? 0), Number(s.dataset.n ?? 4));
  stageCount.textContent = `${pad(k + 1)} / ${pad(FEATURED.length)}`;
};
if (!compact) activate(0);
const chapterIO = new IntersectionObserver(
  (es) => es.forEach((e) => e.isIntersecting && activate(Number((e.target as HTMLElement).dataset.k))),
  { rootMargin: "-45% 0px -45% 0px" },
);
if (!compact) arts.forEach((a) => chapterIO.observe(a));

// ---------------------------------------------------------------- in progress and earlier work

$("wip").innerHTML = IN_PROGRESS.map((p) => `
  <article data-reveal style="${tint(p)}">
    <figure class="plate" style="margin:0"><div class="fig" data-fig="${esc(p.figure ?? "")}" aria-label="How ${esc(p.name)} works"></div><figcaption class="foot"><span class="cap">&nbsp;</span><span class="steps"></span></figcaption></figure>
    <div class="head"><h3>${esc(p.name)}</h3>${chip(p)}</div>
    <p>${esc(p.line)}</p>
    <span class="status">${esc(p.points[0] ?? "")}</span>
    ${techList(p.tech.slice(0, 4))}
    <div class="go">${p.links.slice(0, 2).map((l) => ext(l.url, l.label)).join("")}</div>
  </article>`).join("");
document.querySelectorAll("#wip .plate").forEach((plate) => {
  const fig = plate.querySelector<HTMLElement>(".fig")!;
  if (fig.dataset.fig) mountFigure(fig, fig.dataset.fig, plateRead(plate));
});

$("earlier").innerHTML = EARLIER.map((p) => `
  <a class="row" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">
    <b>${esc(p.name)}</b><span>${esc(p.line)}</span><span class="t">${esc((p.tech.filter((t) => t !== "Python").slice(0, 2).join(" · ")) || p.tech[0] || "")}</span><span class="arr" aria-hidden="true">↗</span>
  </a>`).join("");

// ---------------------------------------------------------------- experience

$("roles-note").textContent = `${ROLES.length} roles since ${SINCE}`;
$("roles").innerHTML = ROLES.map(({ role: r, current, key, lead, more }) => `
  <div class="role ${current ? "now" : ""}" data-reveal>
    <div class="when">${esc(r.dates)}<br>${esc(r.location)}</div>
    <div>
      <h3>${esc(r.company)}</h3>
      <p class="ti">${esc(r.title)}</p>
      ${r.context ? `<p class="ctx">${esc(r.context)}</p>` : ""}
      ${points(lead)}
      ${more.length ? `<details><summary>${more.length} more</summary>${points(more)}</details>` : ""}
    </div>
    <div class="key">
      ${current ? `<figure class="plate" style="margin:0"><div class="fig" data-vg="gate" aria-label="How the model router fails closed"></div><figcaption class="foot"><span class="cap">&nbsp;</span><span class="steps"></span></figcaption></figure>` : ""}
      ${key ? `<div><b>${esc(key.value)}</b><span>${esc(key.label)}</span></div>` : ""}
    </div>
  </div>`).join("");
const gatePlate = document.querySelector(".role.now .plate");
if (gatePlate) mountVg(gatePlate.querySelector(".fig")!, "gate", plateRead(gatePlate));

$("edu").innerHTML = PROFILE.education.map((e) =>
  `<li><div>${esc(e.degree)}<br><span>${esc(e.institution)}</span></div><span class="d">${esc(e.graduation)}</span></li>`).join("");

// ---------------------------------------------------------------- skills

$("skills-grid").innerHTML = SKILLS.map((g) => `
  <div data-reveal>
    <div class="plate"><div class="sfig" data-figure="${esc(g.view.figure)}"></div></div>
    <h4>${esc(g.view.label)}</h4>
    <ul>${g.items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>
  </div>`).join("");

// Stock hairline figures load as one small chunk when they come near the viewport.
const stockIO = new IntersectionObserver((es) => {
  for (const e of es) {
    if (!e.isIntersecting) continue;
    stockIO.unobserve(e.target);
    import("./stock.ts").then(({ mountStock }) => mountStock(e.target as HTMLElement, !reduce));
  }
}, { rootMargin: "160px" });
document.querySelectorAll("[data-figure]").forEach((el) => stockIO.observe(el));

// ---------------------------------------------------------------- number tweens and reveals

const countIO = new IntersectionObserver((es) => es.forEach((e) => {
  if (!e.isIntersecting) return;
  countIO.unobserve(e.target);
  const el = e.target as HTMLElement;
  const end = Number(el.dataset.count), dec = Number(el.dataset.decimals), suf = el.dataset.suffix ?? "";
  if (reduce) { el.textContent = end.toFixed(dec) + suf; return; }
  const t0 = performance.now();
  const step = (t: number) => {
    const p = Math.min(1, (t - t0) / 1400);
    el.textContent = (end * (1 - Math.pow(1 - p, 4))).toFixed(dec) + suf;
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}), { threshold: 0.6 });
document.querySelectorAll("[data-count]").forEach((el) => countIO.observe(el));

const revealIO = new IntersectionObserver((es) => es.forEach((e) => {
  if (e.isIntersecting) { e.target.classList.add("is-in"); revealIO.unobserve(e.target); }
}), { threshold: 0.12 });
document.querySelectorAll("[data-reveal]").forEach((el) => revealIO.observe(el));

const askPlate = document.querySelector("#ask .plate")!;
mountFigure(askPlate.querySelector(".fig")!, "cascade", plateRead(askPlate));

// ---------------------------------------------------------------- ask panel

const llm = new LLM();
const TIER: Record<BackendKind, string> = {
  "workers-ai": "GLM-4.7-Flash · Workers AI edge",
  "gemini-nano": "Gemini Nano · on your device",
  webllm: "Llama 3.2 · in your browser",
  canned: "Offline answers · from my profile",
};
const SUGGEST = [
  "What do you do at Virtual Gold?",
  "Which project shows evaluation work?",
  "What roles is he suitable for?",
  "Which projects can I try online?",
];
const panel = $<HTMLDialogElement>("ask-panel"), log = $("ap-log"), empty = $("ap-empty");
const form = $<HTMLFormElement>("ap-form"), input = $<HTMLTextAreaElement>("ap-input"), send = $<HTMLButtonElement>("ap-send");
const tier = $("ap-tier"), tierText = $("ap-tier-text"), fresh = $<HTMLButtonElement>("ap-new");
let ready: Promise<{ kind: BackendKind; label: string }> | null = null;
let busy: AbortController | null = null;

const choose = () => ready ??= llm.detect()
  .catch(() => llm.useCannedFallback())
  .then((b) => { tierText.textContent = TIER[b.kind] ?? b.label; tier.classList.add("ready"); return b; });

const open = (q?: string) => {
  if (!panel.open) panel.showModal();
  input.focus();
  void choose();
  if (q) void ask(q);
};
const close = () => { busy?.abort(); panel.close(); };

document.querySelectorAll<HTMLElement>("[data-suggest]").forEach((box) => {
  box.innerHTML = SUGGEST.map((q) => `<button type="button">${esc(q)}</button>`).join("");
  box.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest("button");
    if (b?.textContent) open(b.textContent);
  });
});
document.querySelectorAll("[data-open-ask]").forEach((b) => b.addEventListener("click", () => open()));
document.querySelector("[data-close-ask]")!.addEventListener("click", close);
panel.addEventListener("click", (e) => { if (e.target === panel) close(); });
panel.addEventListener("cancel", () => busy?.abort());
addEventListener("keydown", (e) => {
  if ((isMac ? e.metaKey : e.ctrlKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    if (panel.open) close(); else open();
  }
});

// "New chat" forgets the earlier turns, so follow-ups start over.
fresh.addEventListener("click", () => {
  busy?.abort();
  llm.resetChat();
  log.replaceChildren(empty);
  fresh.hidden = true;
  input.focus();
});

const fit = () => { input.style.height = "auto"; input.style.height = Math.min(input.scrollHeight, 132) + "px"; };
input.addEventListener("input", () => { fit(); if (!busy) send.disabled = !input.value.trim(); });
// Enter sends the typed question (it stops an answer in progress first). The round button stops while an answer streams.
input.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    const q = input.value.trim();
    if (q) void ask(q);
  }
});
form.addEventListener("submit", (e) => {
  e.preventDefault();
  if (busy) { busy.abort(); return; }
  const q = input.value.trim();
  if (q) void ask(q);
});
const setBusy = (on: boolean) => {
  send.textContent = on ? "■" : "↑";
  send.setAttribute("aria-label", on ? "Stop" : "Send");
  send.disabled = !on && !input.value.trim();
};
const bubble = (cls: string, html: string) => {
  const d = document.createElement("div");
  d.className = `msg ${cls}`;
  d.innerHTML = html;
  log.append(d);
  log.scrollTop = log.scrollHeight;
  return d;
};

// Answer text with the profile's own URLs as links. A URL that is not in the profile stays plain text.
const render = (el: HTMLElement, text: string) => {
  const frag = document.createDocumentFragment();
  for (const part of text.split(/(https:\/\/[^\s)]+[\w/#])/g)) {
    if (!part) continue;
    if (KNOWN_URLS.has(part)) {
      const a = document.createElement("a");
      a.href = part; a.textContent = part; a.target = "_blank"; a.rel = "noopener noreferrer";
      frag.append(a);
    } else frag.append(part.replace(/\*\*(.+?)\*\*/g, "$1"));
  }
  el.replaceChildren(frag);
};

async function ask(q: string) {
  busy?.abort();
  busy = null;
  empty.remove();
  fresh.hidden = false;
  input.value = "";
  fit();
  bubble("you", esc(q));
  const b = await choose();
  const out = bubble("ai wait", `<span class="by">${esc(TIER[b.kind] ?? b.label)}</span><span class="txt"></span>`);
  const txt = out.querySelector<HTMLElement>(".txt")!;
  const mine = new AbortController();
  busy = mine;
  setBusy(true);
  const signal = mine.signal;
  let text = "";
  try {
    for await (const delta of llm.stream(q, signal)) {
      if (signal.aborted) break;
      // Fixed and offline answers arrive in one piece: type them out so every tier feels the same.
      const step = delta.length > 40 && !reduce ? 3 : delta.length;
      for (let i = 0; i < delta.length && !signal.aborted; i += step) {
        text += delta.slice(i, i + step);
        txt.textContent = text;
        log.scrollTop = log.scrollHeight;
        if (step < delta.length) await new Promise((r) => requestAnimationFrame(r));
      }
    }
    render(txt, text);
  } catch {
    if (!signal.aborted) {
      // A live model failed mid-answer: answer this turn offline instead.
      try {
        text = "";
        for await (const delta of llm.offline(q)) text += delta;
        out.querySelector(".by")!.textContent = TIER.canned;
        render(txt, text);
      } catch {
        txt.textContent = `Something went wrong. Email me at ${EMAIL} instead.`;
      }
    }
  }
  if (signal.aborted) txt.textContent += txt.textContent ? " [stopped]" : "[stopped]";
  out.classList.remove("wait");
  if (busy === mine) { busy = null; setBusy(false); }
  if (panel.open) input.focus();
}
