// Project figures drawn on the hairline kernel (public/hl-kernel.js, MIT, Lucas Marques).
// Each figure shows how one project works, as a short story of steps.
// The story plays by itself while the figure is on screen. The pointer scrubs it:
// left to right across the figure walks the steps in order.

const {
  Cam, fit, proj, facing, rings, prism, solid, put, mk, open,
  tween, tset, tval, tdone, register, pointer, flatDot, place, clamp, reducedMotion,
} = HL;

// ---------------------------------------------------------------- toolkit

// Review switch: ?motion=full plays the stories even when the system asks for reduced motion.
export const FORCE_MOTION = new URLSearchParams(location.search).get("motion") === "full";

function scene(svg, S, pts, cx = 200, cy = 166) {
  const C = Cam(45, 0.5, S);
  fit(C, pts, cx, cy);
  return { C, P: proj(C), front: facing(C), g: mk("g", {}, svg) };
}

// A rounded solid whose position, base height and height each run on a tween.
function block(sc, x0, y0, x1, y1, z0, h, o = {}) {
  const r = o.r ?? 2.2, b = o.b ?? 0.8;
  const el = solid(o.parent ?? sc.g);
  const t = { x: tween(0), y: tween(0), z: tween(z0), h: tween(h) };
  let last = "", shown = true;
  return {
    el, t,
    draw(now) {
      if (!shown) return;
      const x = tval(t.x, now), y = tval(t.y, now), z = tval(t.z, now), hh = Math.max(0.5, tval(t.h, now));
      const key = `${x.toFixed(2)} ${y.toFixed(2)} ${z.toFixed(2)} ${hh.toFixed(2)}`;
      if (key === last) return;
      last = key;
      const [ring, inner] = rings(x0 + x, y0 + y, x1 + x, y1 + y, r, b);
      put(el, prism(sc.P, sc.front, ring, inner, z, z + hh));
    },
    moving: (now) => !(tdone(t.x, now) && tdone(t.y, now) && tdone(t.z, now) && tdone(t.h, now)),
    to(now, o2, delay = 0) { for (const k in o2) tset(t[k], o2[k], now, delay); },
    mark(state) {
      el.sil.classList.toggle("hi", state === "hi");
      el.sil.classList.toggle("lo", state === "lo");
    },
    show(on) { shown = on; el.g.style.display = on ? "" : "none"; if (on) last = ""; },
    center: (now, dz = 0) => [x0 + (x1 - x0) / 2 + tval(t.x, now), y0 + (y1 - y0) / 2 + tval(t.y, now), tval(t.z, now) + tval(t.h, now) + dz],
  };
}

// A guide line between two world points. Hidden when set to null.
function guide(sc, cls = "nf dash", parent) {
  const el = mk("path", { class: cls, d: "" }, parent ?? sc.g);
  return {
    el,
    set(a, b) { el.setAttribute("d", a && b ? open([sc.P(...a), sc.P(...b)]) : ""); },
    cls(c) { el.setAttribute("class", c); },
  };
}

// Runs a story: steps = [{ cap, hold?, apply(now) }]. draw(now) redraws every part.
function story({ stage, read }, steps, draw) {
  let i = -1, acc = 0, over = false;
  const auto = FORCE_MOTION || !reducedMotion();
  const go = (k, now) => {
    if (k === i) return;
    i = k;
    steps[k].apply(now);
    read(steps[k].cap, k, steps.length);
  };
  const B = register(stage, (dt, now) => {
    if (i < 0) go(0, now);
    if (!over && auto) {
      acc += dt * 1000;
      if (acc > (steps[i].hold ?? 2400)) { acc = 0; go((i + 1) % steps.length, now); }
    }
    draw(now);
    return auto || over;
  });
  const off = pointer(stage, {
    move: (p) => {
      over = true; acc = 0;
      go(clamp(Math.floor((p[0] / 400) * steps.length), 0, steps.length - 1), performance.now());
      B.wake();
    },
    leave: () => { over = false; acc = 0; B.wake(); },
  });
  return {
    destroy: () => { B.unregister(); off(); },
    // Start the story again from its first step, for example when its project becomes active.
    restart: () => { i = -1; acc = 0; B.wake(); },
    // Review hook: hold the story on step k.
    hold: (k) => { over = true; go(k, performance.now()); B.wake(); },
  };
}

const plinth = (sc, x0, y0, x1, y1, r = 6) => block(sc, x0, y0, x1, y1, -4, 4, { r, b: 1.6 });
const drawAll = (parts) => (now) => parts.forEach((p) => p.draw(now));

// ---------------------------------------------------------------- figures
// Every step sets the whole scene, so the pointer can jump to any step.

export const FIGURES = {};
const dotCls = (el, c) => el.setAttribute("class", c);

// Hero. Virtual Gold: confidential work stays on self-hosted models, the rest may use cloud LLMs.
FIGURES.routing = (ctx) => {
  const sc = scene(ctx.svg, 1.95, [[-10, -10, -4], [150, 150, -4], [150, -10, 50], [-10, 150, 0], [0, 0, 60]]);
  const parts = [plinth(sc, -6, -6, 146, 146, 10)];
  const toRack = guide(sc, "nf dash lo"), toCloud = guide(sc, "nf dash lo");
  toRack.set([72, 74, 0.1], [30, 76, 0.1]);
  toCloud.set([72, 60, 0.1], [90, 34, 0.1]);
  const rack = block(sc, 0, 56, 30, 96, 0, 44, { r: 3 });
  const blades = [0, 1, 2, 3].map((k) => block(sc, 31, 60, 34, 92, 6 + k * 9, 4, { r: 1, b: 0.4 }));
  const posts = [block(sc, 64, 4, 70, 10, 0, 34, { r: 1.5 }), block(sc, 112, 4, 118, 10, 0, 34, { r: 1.5 })];
  const cloud = block(sc, 56, -2, 126, 34, 34, 6, { r: 6, b: 1.4 });
  const router = block(sc, 58, 60, 86, 88, 0, 14, { r: 4 });
  const req = block(sc, 104, 104, 116, 116, 0, 10, { r: 3 });
  const conf = flatDot(sc.g, sc.C, 1.1, "dot off");
  parts.push(rack, ...blades, ...posts, cloud, router, req);
  const draw = (now) => { parts.forEach((p) => p.draw(now)); place(conf, sc.P(...req.center(now, 0.1))); };
  const S = (k, now) => {
    const at = [[0, 0, 0], [-38, -38, 14], [-94, -32, 44], [-14, -96, 40]][k];
    req.to(now, { x: at[0], y: at[1], z: at[2] });
    req.mark(k === 0 ? "hi" : "");
    router.mark(k === 1 ? "hi" : "");
    rack.mark(k === 2 ? "hi" : k === 3 ? "lo" : "");
    cloud.mark(k === 3 ? "hi" : k === 2 ? "lo" : "");
    toRack.cls(k === 2 ? "nf hi" : "nf dash lo");
    toCloud.cls(k === 3 ? "nf hi" : "nf dash lo");
    dotCls(conf, k === 2 ? "dot" : k === 3 ? "dot off" : "dot m");
    blades.forEach((b, j) => b.to(now, { x: k === 2 && j === 1 ? 6 : 0 }, 300));
  };
  return story(ctx, [
    { cap: "a request arrives", apply: (now) => S(0, now) },
    { cap: "the router checks it", apply: (now) => S(1, now) },
    { cap: "confidential: self-hosted Llama", apply: (now) => S(2, now) },
    { cap: "general: a cloud LLM", hold: 2600, apply: (now) => S(3, now) },
  ], draw);
};

// Performance & Quality Lab: a probe of the questions decides, or the full set runs.
FIGURES.probe = (ctx) => {
  const sc = scene(ctx.svg, 2.35, [[-6, -6, -4], [118, 60, -4], [118, -6, 0], [-6, 60, -4], [0, 0, 22], [134, 34, 34]]);
  const parts = [plinth(sc, -6, -6, 114, 60)];
  const tiles = [];
  for (let s = 0; s <= 13; s++) for (let i = 0; i < 10; i++) {
    const j = s - i;
    if (j < 0 || j > 4) continue;
    const t = block(sc, i * 11 + 1.5, j * 11 + 1.5, i * 11 + 9.5, j * 11 + 9.5, 0, 2, { r: 1.6, b: 0.7 });
    t.i = i; t.j = j; t.probe = (i * 3 + j * 7) % 5 === 0; t.used = t.probe || (i * 7 + j * 3) % 10 < 3;
    tiles.push(t); parts.push(t);
  }
  const base = block(sc, 120, 16, 136, 32, -4, 4, { r: 3, b: 1 });
  const decision = block(sc, 123, 19, 133, 29, 0, 3, { r: 2.4 });
  parts.push(base, decision);
  const d = (t) => (t.i + t.j) * 30;
  const S = (k, now) => {
    tiles.forEach((t) => {
      t.to(now, { h: [2, t.probe ? 16 : 2, t.probe ? 16 : 2, 9, t.used ? 9 : 2][k] }, d(t));
      t.mark(["", t.probe ? "hi" : "lo", t.probe ? "" : "lo", "", t.used ? "hi" : "lo"][k]);
    });
    decision.to(now, { h: k >= 2 ? 30 : 3 }, k === 3 ? 500 : 0);
    decision.mark(k === 2 ? "hi" : k < 2 ? "lo" : "");
  };
  return story(ctx, [
    { cap: "full set: 315 questions", apply: (now) => S(0, now) },
    { cap: "probe: 63 of 315", apply: (now) => S(1, now) },
    { cap: "confident: decide early", apply: (now) => S(2, now) },
    { cap: "unsure: run the full set", apply: (now) => S(3, now) },
    { cap: "average: 43.3% of tokens", hold: 2800, apply: (now) => S(4, now) },
  ], drawAll(parts));
};

// Postmortem Agent: claims cite evidence lines, a falsifier challenges, a human finalizes.
FIGURES.evidence = (ctx) => {
  const sc = scene(ctx.svg, 2.1, [[0, 0, -3], [118, 100, -3], [118, -32, 10], [0, 100, 0], [100, 84, 30]]);
  const parts = [];
  parts.push(block(sc, 0, 0, 44, 96, -3, 3, { r: 4, b: 1.2 }));
  const lines = [];
  for (let j = 0; j < 8; j++) { const l = block(sc, 5, 4 + j * 11.5, 39, 11 + j * 11.5, 0, 1.2, { r: 1.4, b: 0.5 }); lines.push(l); parts.push(l); }
  const fals = block(sc, 74, -30, 92, -14, 0, 12, { r: 3 });
  parts.push(fals, block(sc, 62, 12, 118, 100, -3, 3, { r: 5, b: 1.2 }));
  const claims = [];
  for (let k = 0; k < 4; k++) { const c = block(sc, 68, 18 + k * 15, 112, 27 + k * 15, 0, 1.2, { r: 1.6, b: 0.5 }); claims.push(c); parts.push(c); }
  const stamp = block(sc, 94, 80, 110, 96, 24, 8, { r: 7.9, b: 1.2 });
  parts.push(stamp);
  const cite = guide(sc, "nf hi dash");
  let citing = false;
  const draw = (now) => {
    parts.forEach((p) => p.draw(now));
    cite.set(citing ? claims[1].center(now) : null, lines[5].center(now));
    stamp.el.g.style.display = tval(stamp.t.z, now) > 20 ? "none" : "";
  };
  const S = (k, now) => {
    citing = k === 1;
    lines.forEach((l, j) => { l.to(now, { h: (k === 1 && j === 5) || (k === 2 && j === 1) ? 4 : 1.2 }, k === 2 ? 300 : 0); l.mark((k === 0 && j === 0) || (k === 1 && j === 5) || (k === 2 && j === 1) ? "hi" : ""); });
    claims.forEach((c, j) => { c.to(now, { h: k === 1 && j === 1 ? 4 : 1.2 }); c.mark(j !== 1 ? "" : k === 1 ? "hi" : k >= 2 ? "lo" : ""); });
    fals.to(now, { y: k === 2 ? 22 : 0 }); fals.mark(k === 2 ? "hi" : "");
    if (k === 3) { stamp.t.z.from = 24; stamp.t.z.to = 24; stamp.to(now, { z: 0 }); } else stamp.to(now, { z: 24 });
    stamp.mark(k === 3 ? "hi" : "");
  };
  return story(ctx, [
    { cap: "evidence: addressable lines", apply: (now) => S(0, now) },
    { cap: "a claim cites line 6", apply: (now) => S(1, now) },
    { cap: "falsifier: counterevidence", apply: (now) => S(2, now) },
    { cap: "a human finalizes the cause", hold: 2800, apply: (now) => S(3, now) },
  ], draw);
};

// Concurrent Reservation API: request A locks each night in date order, B waits, A books the last room.
FIGURES.nights = (ctx) => {
  const sc = scene(ctx.svg, 2.1, [[-50, 20, -4], [114, 20, -4], [114, 70, -4], [-50, 100, 0], [0, 28, 36], [110, 62, 22]]);
  const parts = [plinth(sc, -4, 20, 112, 70)];
  const wait = guide(sc, "nf dash lo");
  const nights = [], locks = [];
  for (let k = 0; k < 4; k++) {
    const n = block(sc, 4 + k * 27, 28, 25 + k * 27, 62, 0, 10, { r: 3 });
    const l = block(sc, 8 + k * 27, 33, 21 + k * 27, 57, 30, 3, { r: 2.2, b: 0.7 });
    nights.push(n); locks.push(l); parts.push(n, l);
  }
  const A = block(sc, -46, 76, -34, 88, 0, 10, { r: 5.9, b: 1 });
  const B = block(sc, -46, 92, -34, 104, 0, 10, { r: 5.9, b: 1 });
  parts.push(A, B);
  const draw = (now) => {
    parts.forEach((p) => p.draw(now));
    locks.forEach((l) => { l.el.g.style.display = tval(l.t.z, now) > 26 ? "none" : ""; });
  };
  const S = (k, now) => {
    const booked = k === 3;
    nights.forEach((n, j) => { n.to(now, { h: booked ? 18 : 10 }, booked ? j * 90 : 0); n.mark(booked ? "hi" : ""); });
    locks.forEach((l, j) => {
      if (k === 0) { l.to(now, { z: 30 }); return; }
      if (k === 1 && tval(l.t.z, now) > 26) { l.t.z.from = 30; l.t.z.to = 30; }
      l.to(now, { z: booked ? 18 : 10 }, k === 1 ? 250 + j * 220 : booked ? j * 90 : 0);
      l.mark("");
    });
    A.to(now, { x: [0, 50, 50, 170][k] }); A.mark(k === 1 ? "hi" : "");
    B.to(now, { x: k === 2 ? 34 : 0 }, k === 3 ? 300 : 0); B.mark(k === 2 ? "hi" : k === 3 ? "lo" : "");
    wait.set(k === 2 ? [-6, 98, 0.1] : null, [14, 62, 0.1]);
  };
  return story(ctx, [
    { cap: "1 room left on 4 nights", apply: (now) => S(0, now) },
    { cap: "A locks the nights in date order", apply: (now) => S(1, now) },
    { cap: "B waits on the first night", apply: (now) => S(2, now) },
    { cap: "A books; B finds none left", hold: 2800, apply: (now) => S(3, now) },
  ], draw);
};

// Executive Intelligence Copilot: documents are indexed, four topic searches run in parallel, a cited brief stacks up.
FIGURES.brief = (ctx) => {
  const sc = scene(ctx.svg, 2.05, [[0, 16, -4], [150, 16, -4], [150, 70, -4], [0, 70, -4], [0, 20, 22], [146, 62, 26]]);
  const parts = [plinth(sc, -4, 16, 150, 70)];
  const docs = [0, 1, 2].map((k) => block(sc, 2 + k * 2, 24 - k * 2, 30 + k * 2, 60 - k * 2, 2 + k * 7, 1.5, { r: 2, b: 0.6 }));
  const index = block(sc, 46, 26, 76, 60, 0, 16, { r: 4 });
  parts.push(...docs, index);
  const dots = [];
  for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { const el = flatDot(sc.g, sc.C, 0.9, "dot off"); place(el, sc.P(54 + a * 7, 35 + b * 7, 16)); dots.push(el); }
  const tokens = [0, 1, 2, 3].map((k) => block(sc, 80, 25 + k * 9, 87, 31 + k * 9, 0, 4, { r: 1.8, b: 0.6 }));
  const plates = [0, 1, 2].map(() => block(sc, 112, 24, 146, 62, 0, 1.6, { r: 4, b: 1 }));
  parts.push(...tokens, ...plates);
  const S = (k, now) => {
    docs.forEach((d, j) => { d.to(now, { z: k === 0 ? 2 + j * 7 : j * 1.8 }); d.mark(k === 0 && j === 2 ? "hi" : ""); });
    index.mark(k === 1 ? "hi" : "");
    dots.forEach((el) => dotCls(el, k === 0 ? "dot off" : "dot m"));
    tokens.forEach((t) => { t.to(now, { x: k === 2 ? 20 : 0 }, k === 3 ? 200 : 0); t.mark(k === 2 ? "hi" : "lo"); });
    plates.forEach((p, j) => { p.to(now, { z: k === 3 ? j * 8 : 0 }, k === 3 ? j * 160 : 0); p.mark(k === 3 && j === 2 ? "hi" : ""); });
  };
  return story(ctx, [
    { cap: "documents and notes", apply: (now) => S(0, now) },
    { cap: "indexed per meeting", apply: (now) => S(1, now) },
    { cap: "topic searches in parallel", apply: (now) => S(2, now) },
    { cap: "cited brief, actions, agenda", hold: 2800, apply: (now) => S(3, now) },
  ], drawAll(parts));
};

// Overrun Advisor: a SHAP waterfall. Each feature pushes the effort estimate; the strongest signal gets advice.
FIGURES.waterfall = (ctx) => {
  const sc = scene(ctx.svg, 2.3, [[-4, 8, -4], [112, 8, -4], [112, 66, 0], [-4, 36, -4], [0, 10, 42], [104, 30, 42]]);
  const parts = [plinth(sc, -4, 8, 112, 36)];
  const base = 20, vals = [6, -4, 16, 3, -2];
  const b0 = block(sc, 0, 14, 10, 30, 0, base, { r: 2.4 });
  let cum = base;
  const geo = vals.map((v) => { const g = { z: v > 0 ? cum : cum + v, h: Math.abs(v), at: cum }; cum += v; return g; });
  const bars = vals.map((v, k) => block(sc, (k + 1) * 15, 14, (k + 1) * 15 + 10, 30, base, 0.6, { r: 2.4 }));
  const total = block(sc, 90, 14, 100, 30, 0, 0.6, { r: 2.4 });
  const advice = block(sc, 64, 44, 104, 64, 0, 1.4, { r: 3, b: 0.8 });
  parts.push(b0, ...bars, total, advice);
  const S = (k, now) => {
    b0.mark(k === 0 ? "hi" : "");
    bars.forEach((b, j) => {
      b.to(now, k === 0 ? { z: geo[j].at, h: 0.6 } : { z: geo[j].z, h: geo[j].h }, k === 1 ? j * 180 : 0);
      b.mark(k === 0 ? "lo" : k === 2 && j === 2 ? "hi" : "");
    });
    total.to(now, { h: k >= 2 ? cum : 0.6 }); total.mark(k < 2 ? "lo" : "");
    advice.to(now, { z: k === 3 ? 8 : 0 }); advice.mark(k === 3 ? "hi" : "lo");
  };
  return story(ctx, [
    { cap: "baseline estimate", apply: (now) => S(0, now) },
    { cap: "each feature pushes it", apply: (now) => S(1, now) },
    { cap: "the strongest risk signal", apply: (now) => S(2, now) },
    { cap: "advice for that signal", hold: 2800, apply: (now) => S(3, now) },
  ], drawAll(parts));
};

// Portfolio Shell: answers come from the device, else the edge, else offline.
FIGURES.cascade = (ctx) => {
  const sc = scene(ctx.svg, 2.0, [[0, 20, 0], [124, 20, 0], [124, 54, 0], [0, 54, 0], [18, 37, 62]]);
  const edge = block(sc, 0, 20, 36, 54, 0, 22, { r: 4 });
  const device = block(sc, 44, 20, 80, 54, 0, 36, { r: 4 });
  const lid = block(sc, 47, 20, 77, 23, 36, 18, { r: 1.2, b: 0.4 });
  const lights = [0, 1, 2].map(() => flatDot(sc.g, sc.C, 1, "dot off"));
  const offline = block(sc, 88, 20, 124, 54, 0, 8, { r: 4 });
  const cards = [0, 1].map((k) => block(sc, 94 + k * 3, 26 + k * 3, 114 + k * 3, 46 + k * 3, 8 + k * 2, 1.2, { r: 2, b: 0.5 }));
  const q = block(sc, 14, 33, 22, 41, 56, 8, { r: 2.4 });
  const parts = [edge, device, lid, offline, ...cards, q];
  lights.forEach((l, k) => place(l, sc.P(10 + k * 8, 37, 22)));
  const tiers = [edge, device, offline];
  const S = (k, now) => {
    const at = [[0, 56], [0, 22], [44, 36], [88, 12]][k];
    q.to(now, { x: at[0], z: at[1] }); q.mark(k === 0 ? "hi" : "");
    tiers.forEach((t, j) => t.mark(j === k - 1 ? "hi" : j < k - 1 ? "lo" : ""));
    lights.forEach((l) => dotCls(l, k === 1 ? "dot" : "dot off"));
  };
  return story(ctx, [
    { cap: "a visitor asks", apply: (now) => S(0, now) },
    { cap: "GLM-4.7-Flash at the edge", apply: (now) => S(1, now) },
    { cap: "else Gemini Nano on the device", apply: (now) => S(2, now) },
    { cap: "else offline answers", hold: 2800, apply: (now) => S(3, now) },
  ], drawAll(parts));
};

// EvalTrust: two eval exports are paired by example ID, unusable rows are skipped, then the evidence is weighed.
FIGURES.pairs = (ctx) => {
  const sc = scene(ctx.svg, 2.15, [[-4, -4, -4], [124, -4, -4], [124, 80, -4], [-4, 80, -4], [0, 0, 30]]);
  const parts = [plinth(sc, -4, -4, 124, 80)];
  const links = [0, 1, 2, 3, 4, 5].map(() => guide(sc, "nf dash lo"));
  const L = [], R = [];
  for (let k = 0; k < 6; k++) {
    L.push(block(sc, 2, 2 + k * 12.5, 30, 10 + k * 12.5, 0, 3, { r: 2, b: 0.6 }));
    R.push(block(sc, 64, 2 + k * 12.5, 92, 10 + k * 12.5, 0, 3, { r: 2, b: 0.6 }));
  }
  const verdict = block(sc, 104, 30, 118, 44, 0, 3, { r: 3 });
  parts.push(...L, ...R, verdict);
  const skip = 3;
  const S = (k, now) => {
    links.forEach((l, j) => {
      l.set(k >= 1 && j !== skip ? [30, 6 + j * 12.5, 0.1] : null, [64, 6 + j * 12.5, 0.1]);
      l.cls(k === 1 ? "nf hi" : "nf lo");
    });
    [L, R].forEach((col) => col.forEach((t, j) => {
      const dropped = k >= 2 && j === skip;
      t.to(now, { h: dropped ? 0.6 : 3 }); t.mark(dropped ? "lo" : k === 0 && col === L && j === 0 ? "hi" : "");
    }));
    verdict.to(now, { h: k === 3 ? 26 : 3 }); verdict.mark(k === 3 ? "hi" : "lo");
  };
  return story(ctx, [
    { cap: "LangSmith and Ragas exports", apply: (now) => S(0, now) },
    { cap: "rows paired by example ID", apply: (now) => S(1, now) },
    { cap: "unusable rows skipped", apply: (now) => S(2, now) },
    { cap: "enough evidence to decide?", hold: 2800, apply: (now) => S(3, now) },
  ], drawAll(parts));
};

// Distributed KV store: write-ahead log first, then the memtable; after a crash, replay intact records and drop a damaged tail.
FIGURES.wal = (ctx) => {
  const sc = scene(ctx.svg, 2.4, [[-4, 14, -4], [104, 14, -4], [104, 60, -4], [-4, 60, -4], [0, 20, 30]]);
  const parts = [plinth(sc, -4, 14, 104, 60)];
  const recs = [0, 1, 2, 3, 4].map((k) => block(sc, 2, 22, 30, 52, k * 4.4, 2.8, { r: 2.4, b: 0.7 }));
  const table = block(sc, 56, 18, 100, 56, 0, 6, { r: 4 });
  parts.push(...recs, table);
  const cells = [];
  for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { const c = block(sc, 61 + a * 19, 23 + b * 15, 76 + a * 19, 35 + b * 15, 6, 2, { r: 2, b: 0.6 }); cells.push(c); parts.push(c); }
  const draw = (now) => {
    parts.forEach((p) => p.draw(now));
    recs.forEach((r) => { r.el.g.style.display = tval(r.t.z, now) > 26 ? "none" : ""; });
  };
  const drop = (r, z, now, extra = {}) => { if (tval(r.t.z, now) > 26) { r.t.z.from = 30; r.t.z.to = 30; } r.to(now, { z, ...extra }); };
  const S = (k, now) => {
    recs.slice(0, 3).forEach((r, j) => { r.to(now, { z: j * 4.4, x: 0 }); r.mark(k === 3 ? "hi" : ""); });
    drop(recs[3], 13.2, now, { x: 0 }); recs[3].mark(k === 0 ? "hi" : k === 3 ? "hi" : "");
    if (k === 2) { drop(recs[4], 17.6, now, { x: 7 }); recs[4].mark("lo"); } else recs[4].to(now, { z: 30, x: 0 });
    cells.forEach((c, j) => {
      const h = k === 0 ? (j < 3 ? 6 : 2) : k === 2 ? 0.6 : 6;
      c.to(now, { h }, k === 3 ? 400 + j * 140 : 0);
      c.mark(k === 1 && j === 3 ? "hi" : k === 2 ? "lo" : "");
    });
  };
  return story(ctx, [
    { cap: "put: append to the WAL first", apply: (now) => S(0, now) },
    { cap: "then update the memtable", apply: (now) => S(1, now) },
    { cap: "a crash mid-write", apply: (now) => S(2, now) },
    { cap: "replay intact, drop the bad tail", hold: 3000, apply: (now) => S(3, now) },
  ], draw);
};

// GPT from scratch: a forward pass runs left to right, gradients flow back right to left.
FIGURES.backprop = (ctx) => {
  const sc = scene(ctx.svg, 2.4, [[-4, -4, -4], [100, -4, -4], [100, 62, -4], [-4, 62, -4], [0, 0, 24]]);
  const parts = [plinth(sc, -4, -4, 100, 62)];
  const layers = [0, 1, 2].map(() => []);
  for (let s = 0; s <= 5; s++) for (let L = 0; L < 3; L++) {
    const n = s - L;
    if (n < 0 || n > 3) continue;
    const b = block(sc, L * 40 + 4, n * 15 + 2, L * 40 + 14, n * 15 + 12, 0, 4, { r: 2.4 });
    layers[L][n] = b; parts.push(b);
  }
  const each = (f) => layers.forEach((l, L) => l.forEach((b, n) => f(b, L, n)));
  const fwd = (L, n) => 8 + ((n * 5 + L * 3) % 7) * 2;
  const S = (k, now) => each((b, L, n) => {
    const h = [L === 0 ? 12 : 4, fwd(L, n), L === 2 ? (n === 1 ? 24 : 4) : fwd(L, n), 3][k];
    const delay = k === 1 ? L * 260 : k === 3 ? (2 - L) * 260 : 0;
    b.to(now, { h }, delay);
    b.mark([L === 0 ? "hi" : "", L === 2 ? "hi" : "", L === 2 ? (n === 1 ? "hi" : "lo") : "", L === 0 ? "hi" : ""][k]);
  });
  return story(ctx, [
    { cap: "inputs", apply: (now) => S(0, now) },
    { cap: "forward pass", apply: (now) => S(1, now) },
    { cap: "softmax and loss", apply: (now) => S(2, now) },
    { cap: "backprop: gradients flow back", hold: 2800, apply: (now) => S(3, now) },
  ], drawAll(parts));
};

// ---------------------------------------------------------------- host

export function mountFigure(el, name, onStep) {
  HL.inject(document);
  el.setAttribute("data-hairline", name);
  el.setAttribute("role", "img");
  const svg = mk("svg", { viewBox: "0 0 400 320", "aria-hidden": "true" }, el);
  const stop = FIGURES[name]({ stage: el, svg, read: (cap, k, n) => onStep && onStep(cap, k, n) });
  // The kernel reads the system setting when its loop starts, so the override goes after the first mount.
  if (FORCE_MOTION) HL.setReducedMotion(false);
  return stop;
}
