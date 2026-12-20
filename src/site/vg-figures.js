// Virtual Gold figure candidates, drawn on the hairline kernel (public/hl-kernel.js, MIT, Lucas Marques).
// This is an experiment for review in design/vg-lab.html. The live site does not use this file.
// The toolkit below is copied from design/figures.js. The new parts are `sheet`, `trace`, `rider` and `jump`.

const {
  Cam, fit, proj, facing, rings, prism, solid, put, mk, open, poly, seg, rrect,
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
// o.offset(now) adds a moving [dx, dy, dz], for a part that rides a path (see `rider`).
// o.n sets the steps round each corner, for large round parts.
function block(sc, x0, y0, x1, y1, z0, h, o = {}) {
  const r = o.r ?? 2.2, b = o.b ?? 0.8;
  const el = solid(o.parent ?? sc.g);
  const t = { x: tween(0), y: tween(0), z: tween(z0), h: tween(h) };
  let last = "", shown = true;
  const off = o.offset ?? (() => [0, 0, 0]);
  const ringsAt = (a0, b0, a1, b1) => o.n
    ? [rrect(a0, b0, a1, b1, r, o.n), rrect(a0 + b, b0 + b, a1 - b, b1 - b, Math.max(0.3, r - b), o.n)]
    : rings(a0, b0, a1, b1, r, b);
  return {
    el, t,
    draw(now) {
      if (!shown) return;
      const d = off(now);
      const x = tval(t.x, now) + d[0], y = tval(t.y, now) + d[1], z = tval(t.z, now) + d[2], hh = Math.max(0.5, tval(t.h, now));
      const key = `${x.toFixed(2)} ${y.toFixed(2)} ${z.toFixed(2)} ${hh.toFixed(2)}`;
      if (key === last) return;
      last = key;
      const [ring, inner] = ringsAt(x0 + x, y0 + y, x1 + x, y1 + y);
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

// Puts a part on a value at once, with no motion. A story uses it to restart a journey from its start.
function jump(b, o) {
  for (const k in o) { const tw = b.t[k]; tw.from = tw.to = o[k]; tw.t0 = -1e9; }
}

// A thin sheet with marks on its top face: ruled lines and rounded boxes, in world units at rest.
// marks: [{ line: [x0, y0, x1, y1] } | { box: [x0, y0, x1, y1] }]. Each mark is a path; set its class with markCls.
function sheet(sc, x0, y0, x1, y1, z0, h, o = {}) {
  const g = mk("g", {}, o.parent ?? sc.g);
  const b = block(sc, x0, y0, x1, y1, z0, h, { ...o, parent: g });
  const marks = (o.marks ?? []).map((m) => ({ ...m, el: mk("path", { class: m.cls ?? "nf lo", d: "" }, g) }));
  const base = b.draw;
  let last = "", shown = true;
  b.g = g;
  b.draw = (now) => {
    if (!shown) return;
    base(now);
    const x = tval(b.t.x, now), y = tval(b.t.y, now), top = tval(b.t.z, now) + Math.max(0.5, tval(b.t.h, now));
    const key = `${x.toFixed(2)} ${y.toFixed(2)} ${top.toFixed(2)}`;
    if (key === last) return;
    last = key;
    const P = (u, v) => sc.P(u + x, v + y, top);
    for (const m of marks) {
      const d = m.line
        ? seg(P(m.line[0], m.line[1]), P(m.line[2], m.line[3]))
        : poly(rrect(...m.box, m.r ?? 1.2, 3).map((q) => P(q.u, q.v)));
      m.el.setAttribute("d", d);
    }
  };
  b.markCls = (i, c) => marks[i].el.setAttribute("class", c);
  b.show = (on) => { shown = on; g.style.display = on ? "" : "none"; if (on) last = ""; };
  // The world point at the centre of mark i, on the sheet's top, at its target pose.
  b.markAt = (i) => {
    const m = marks[i], q = m.line ?? m.box;
    return [(q[0] + q[2]) / 2 + b.t.x.to, (q[1] + q[3]) / 2 + b.t.y.to, b.t.z.to + b.t.h.to];
  };
  return b;
}

// A line through world points that grows from its first point to its last on a tween (0 to 1).
function trace(sc, cls = "nf hi", parent) {
  const el = mk("path", { class: cls, d: "" }, parent ?? sc.g);
  const t = tween(0);
  let pts = [], last = NaN;
  return {
    el, t,
    set(world) { pts = world.map((p) => sc.P(...p)); last = NaN; },
    to(now, v, delay = 0) { tset(t, v, now, delay); },
    cls(c) { el.setAttribute("class", c); },
    draw(now) {
      const l = tval(t, now);
      if (l === last) return;
      last = l;
      el.setAttribute("d", partial(pts, l));
    },
  };
}

// A journey along a polyline of world points, on one tween from 0 (first point) to 1 (last point).
// Give a block offset: (now) => ride.at(now). ride.go(now, pts, delay) starts a new journey from its first point.
function rider(dur = 1400) {
  const t = tween(0, dur);
  let pts = [[0, 0, 0]];
  return {
    t,
    at(now) { return along(pts, tval(t, now)); },
    go(now, p, delay = 0) { pts = p; t.from = 0; t.to = 0; t.t0 = -1e9; tset(t, 1, now, delay); },
    stay(p) { pts = [p]; t.from = t.to = 1; t.t0 = -1e9; },
  };
}

function along(pts, l) {
  if (pts.length === 1) return pts[0];
  const len = [];
  let total = 0;
  for (let k = 1; k < pts.length; k++) { const d = Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1], pts[k][2] - pts[k - 1][2]); len.push(d); total += d; }
  let left = total * clamp(l, 0, 1);
  for (let k = 1; k < pts.length; k++) {
    if (left > len[k - 1] && k < pts.length - 1) { left -= len[k - 1]; continue; }
    const f = len[k - 1] ? Math.min(1, left / len[k - 1]) : 1, a = pts[k - 1], b = pts[k];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  }
  return pts[pts.length - 1];
}

function partial(pts, l) {
  if (l <= 0.002 || pts.length < 2) return "";
  const len = [];
  let total = 0;
  for (let k = 1; k < pts.length; k++) { const d = Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); len.push(d); total += d; }
  let left = total * Math.min(1, l);
  const out = [pts[0]];
  for (let k = 1; k < pts.length; k++) {
    if (left >= len[k - 1]) { out.push(pts[k]); left -= len[k - 1]; continue; }
    const f = left / len[k - 1];
    out.push([pts[k - 1][0] + (pts[k][0] - pts[k - 1][0]) * f, pts[k - 1][1] + (pts[k][1] - pts[k - 1][1]) * f]);
    break;
  }
  return open(out);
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
    restart: () => { i = -1; acc = 0; B.wake(); },
    hold: (k) => { over = true; go(clamp(k, 0, steps.length - 1), performance.now()); B.wake(); },
  };
}

const plinth = (sc, x0, y0, x1, y1, r = 6) => block(sc, x0, y0, x1, y1, -4, 4, { r, b: 1.6 });
const drawAll = (parts) => (now) => parts.forEach((p) => p.draw(now));
const dotCls = (el, c) => el.setAttribute("class", c);

// A rule release: a block with a pin through its top. The pin stands for the pinned, SHA-256-digested release.
function evaluator(sc, x0, y0, s, h, o = {}) {
  const body = block(sc, x0, y0, x0 + s, y0 + s, 0, h, { r: 4 });
  const px = x0 + (o.px ?? 5), py = y0 + (o.py ?? 5);
  const pin = block(sc, px - 1.1, py - 1.1, px + 1.1, py + 1.1, h, 8, { r: 1.1, b: 0.35 });
  const head = block(sc, px - 2.6, py - 2.6, px + 2.6, py + 2.6, h + 8, 1.8, { r: 2.6, b: 0.7, n: 8 });
  return { body, pin, head, parts: [body, pin, head], top: h, mid: [x0 + s / 2, y0 + s / 2] };
}

// A lease page: a sheet with a header line, text lines and form rows. A form row is a short label line and a value box.
// text: y of each text line; rows: y of each form row; all relative to the page's corner.
function leasePage(sc, x0, y0, w, d, o = {}) {
  const text = o.text ?? [], rows = o.rows ?? [];
  const marks = [{ line: [x0 + 4, y0 + 4.5, x0 + w * 0.55, y0 + 4.5] }];
  text.forEach((ty, k) => marks.push({ line: [x0 + 4, y0 + ty, x0 + w - 4 - ((k * 7) % 3) * 4, y0 + ty] }));
  const first = marks.length;
  for (const ry of rows) {
    marks.push({ line: [x0 + 4, y0 + ry, x0 + 4 + w * 0.22, y0 + ry] });
    marks.push({ box: [x0 + 6 + w * 0.26, y0 + ry - 2.4, x0 + w - 4, y0 + ry + 2.4], r: 1.2 });
  }
  const p = sheet(sc, x0, y0, x0 + w, y0 + d, o.z ?? 0, o.h ?? 1.2, { r: 2, b: 0.7, marks });
  p.box = (k) => first + 1 + k * 2; // mark index of the value box in row k
  p.boxes = rows.map((_, k) => first + 1 + k * 2);
  return p;
}

// A ledger: a tray with rows laid across it. Rows run along x and stack along y.
function ledger(sc, x0, y0, w, n, o = {}) {
  const pitch = o.pitch ?? 6.5, rd = o.rd ?? 4.4, pad = 3;
  const tray = block(sc, x0, y0, x0 + w, y0 + pad * 2 + (n - 1) * pitch + rd, 0, 2, { r: 4, b: 1 });
  const rows = [];
  for (let j = 0; j < n; j++) rows.push(block(sc, x0 + pad, y0 + pad + j * pitch, x0 + w - pad, y0 + pad + j * pitch + rd, 2, 1.4, { r: 1.6, b: 0.5 }));
  return { tray, rows, parts: [tray, ...rows] };
}

// ---------------------------------------------------------------- figures
// Every step sets the whole scene, so the pointer can jump to any step.

export const VG_FIGURES = {};

// Candidate 1. Packet: the lease packet opens into its pages, the pages with details slide out,
// one value box lights, and a line runs from it to the rule release, where one of five lamps lights.
// The five lamps are the five outcomes: Met, Needs fixing, Details missing, Does not apply, Not yet due.
VG_FIGURES.packet = (ctx) => {
  const N = 8, W = 40, D = 48, GAP = 4.4, DETAIL = [2, 5], PICK = 5, PULL = 26;
  const sc = scene(ctx.svg, 2.5, [[-8, -8, -4], [94, -8, -4], [94, 82, -4], [-8, 82, -4], [0, 0, N * GAP], [0, D + PULL, 0]]);
  const parts = [plinth(sc, -8, -8, 94, 82, 10)];
  const pages = [];
  for (let j = 0; j < N; j++) {
    const p = leasePage(sc, 0, 0, W, D, { text: [10, 15, 20], rows: [30, 37, 43], z: j * 1.4, h: 0.8 });
    pages.push(p); parts.push(p);
  }
  const ev = evaluator(sc, 60, 8, 24, 14, { px: 6, py: 6 });
  parts.push(...ev.parts);
  const lamps = [0, 1, 2, 3, 4].map((k) => flatDot(sc.g, sc.C, 1.05, "dot off"));
  lamps.forEach((l, k) => place(l, sc.P(64 + k * 4, 28, 14)));
  const OUT = 1; // the lamp for "Needs fixing"
  const link = trace(sc, "nf hi");
  const zb = PICK * GAP + 0.8, bx = 6 + W * 0.26, box = [(bx + W - 4) / 2, 37 + PULL, zb];
  link.set([box, [72, box[1], zb], [72, 40, 14], [64 + OUT * 4, 28, 14]]);
  const draw = (now) => { parts.forEach((p) => p.draw(now)); link.draw(now); };
  const S = (k, now) => {
    pages.forEach((p, j) => {
      const detail = DETAIL.includes(j);
      p.to(now, { z: k === 0 ? j * 1.4 : j * GAP, y: k >= 2 && detail ? PULL : 0 }, k === 1 ? j * 50 : k === 2 && detail ? 150 : 0);
      p.mark(k === 0 && j === N - 1 ? "hi" : k === 2 && detail ? "hi" : k >= 3 && !detail ? "lo" : k === 2 ? "lo" : "");
      p.boxes.forEach((b, r) => p.markCls(b, k >= 3 && j === PICK && r === 1 ? "nf hi" : "nf lo"));
    });
    ev.body.mark(k < 3 ? "lo" : "");
    lamps.forEach((l, j) => dotCls(l, k === 4 && j === OUT ? "dot" : "dot off"));
    link.to(now, k === 4 ? 1 : 0, k === 4 ? 200 : 0);
  };
  return story(ctx, [
    { cap: "Lease packet: 59 to 62 pages", apply: (now) => S(0, now) },
    { cap: "Each page matched to a template", apply: (now) => S(1, now) },
    { cap: "15 to 20 pages hold details", apply: (now) => S(2, now) },
    { cap: "A field read from its value box", apply: (now) => S(3, now) },
    { cap: "Pinned rules: one of five outcomes", hold: 3000, apply: (now) => S(4, now) },
  ], draw);
};

// Five pads in a row across the plate, one for each outcome:
// Met, Needs fixing, Details missing, Does not apply, Not yet due.
// The row runs along (+x, -y), so it reads left to right on screen.
function pads(sc, cx, cy, s = 9, pitch = 9) {
  return [0, 1, 2, 3, 4].map((k) => {
    const x = cx + (k - 2) * pitch, y = cy - (k - 2) * pitch;
    const p = block(sc, x - s / 2, y - s / 2, x + s / 2, y + s / 2, 0, 1.4, { r: 2.4, b: 0.8 });
    p.c = [x, y];
    return p;
  });
}

// Candidate 2. Reconcile: a value read from the lease page and the matching ledger row
// meet on the rule release, and one finding drops onto one of five outcome pads.
VG_FIGURES.reconcile = (ctx) => {
  const sc = scene(ctx.svg, 2.55, [[-6, -6, -4], [98, -6, -4], [98, 98, -4], [-6, 98, -4], [48, 48, 36]]);
  const parts = [plinth(sc, -6, -6, 98, 98, 12)];
  const page = leasePage(sc, -1, 28, 30, 40, { text: [10, 15], rows: [23, 29.5, 36] });
  const led = ledger(sc, 32, -2, 30, 4);
  const ev = evaluator(sc, 36, 36, 24, 16);
  const outs = pads(sc, 72, 72);
  const ROW = 2, OUT = 1; // the ledger's third row; the pad for "Needs fixing"
  const bx = page.markAt(page.box(1));
  const rc = led.rows[ROW].center(0);
  // The parts that travel: the value chip, a copy of the ledger row, and the finding.
  const cr = rider(1300), rr = rider(1300);
  const chip = block(sc, -5, -2.2, 5, 2.2, 0, 2, { r: 1.4, b: 0.5, offset: (now) => cr.at(now) });
  const mrow = block(sc, -12, -2.2, 12, 2.2, 0, 1.4, { r: 1.6, b: 0.5, offset: (now) => rr.at(now) });
  const finding = block(sc, 0, 0, 7, 7, 0, 4.5, { r: 2.2 });
  parts.push(page, ...led.parts, ...ev.parts, ...outs, mrow, chip, finding);
  const UP = 9, AIR = 24, TOP = 16;
  const chipUp = [bx[0], bx[1], UP], rowOut = [rc[0] + 14, rc[1], 2];
  const S = (k, now) => {
    page.mark(k === 0 ? "hi" : "");
    page.boxes.forEach((b, r) => page.markCls(b, k === 1 && r === 1 ? "nf hi" : "nf lo"));
    chip.show(k >= 1 && k <= 3);
    if (k === 1) cr.go(now, [[bx[0], bx[1], 1.2], chipUp], 150);
    if (k === 2) cr.stay(chipUp);
    if (k === 3) cr.go(now, [chipUp, [bx[0], bx[1], AIR], [48, 55, AIR], [48, 55, TOP]], 100);
    chip.mark(k === 1 ? "hi" : "");
    led.rows[ROW].show(k < 2 || k === 4);
    mrow.show(k === 2 || k === 3);
    if (k === 2) rr.go(now, [[rc[0], rc[1], 2], rowOut], 150);
    if (k === 3) rr.go(now, [rowOut, [rowOut[0], rowOut[1], AIR], [48, 47.5, AIR], [48, 47.5, TOP]], 300);
    mrow.mark(k === 2 ? "hi" : "");
    ev.body.mark(k === 3 ? "hi" : "");
    outs.forEach((p, j) => p.mark(k === 4 && j === OUT ? "" : "lo"));
    finding.show(k === 4);
    if (k === 4) {
      jump(finding, { x: 48 - 3.5, y: 51 - 3.5, z: TOP });
      finding.to(now, { x: outs[OUT].c[0] - 3.5, y: outs[OUT].c[1] - 3.5, z: 1.4 }, 150);
    }
    finding.mark(k === 4 ? "hi" : "");
  };
  return story(ctx, [
    { cap: "A lease page and its ledger", apply: (now) => S(0, now) },
    { cap: "A value read from its box", apply: (now) => S(1, now) },
    { cap: "The matching ledger row", apply: (now) => S(2, now) },
    { cap: "A pinned rule release checks both", apply: (now) => S(3, now) },
    { cap: "Finding: needs fixing", hold: 3000, apply: (now) => S(4, now) },
  ], drawAll(parts));
};

// Candidate 3. Trace: findings stand in five stacks, one stack for each outcome. A selected finding
// draws its trace back to the page region and the ledger row behind it. A recheck reruns only what changed.
VG_FIGURES.trace = (ctx) => {
  const sc = scene(ctx.svg, 2.75, [[-6, -6, -4], [90, -6, -4], [90, 90, -4], [-6, 90, -4], [38, 80, 14]]);
  const parts = [plinth(sc, -6, -6, 90, 90, 12)];
  const page = leasePage(sc, -4, 24, 28, 38, { text: [10, 15], rows: [22, 28.5, 35] });
  const led = ledger(sc, 26, -2, 30, 4);
  parts.push(page, ...led.parts);
  // The traces run on the floor and onto the page or the row, so they are painted before the pads and stacks.
  const toPage = trace(sc, "nf hi"), toRow = trace(sc, "nf hi");
  const outs = pads(sc, 60, 60, 10, 10.5);
  parts.push(...outs);
  const COUNT = [4, 2, 2, 1, 1], CH = 1.5, CP = 2.3;
  const chips = [];
  outs.forEach((p, k) => {
    for (let j = 0; j < COUNT[k]; j++) {
      const c = block(sc, p.c[0] - 4, p.c[1] - 4, p.c[0] + 4, p.c[1] + 4, 1.4 + j * CP, CH, { r: 2, b: 0.6 });
      c.k = k; c.j = j; chips.push(c); parts.push(c);
    }
  });
  const sel = chips.find((c) => c.k === 1 && c.j === 1);     // a "Needs fixing" finding
  const moved = chips.find((c) => c.k === 2 && c.j === 1);   // a "Details missing" finding that a recheck settles
  const LIFT = 3;
  const pb = page.markAt(page.box(1)), rb = led.rows[1].center(0), s = outs[1].c;
  // Each trace leaves the selected stack on the floor, climbs onto the page or the tray, and ends at the evidence.
  toPage.set([[s[0], s[1], 0.1], [pb[0], s[1], 0.1], [pb[0], 62.5, 0.1], [pb[0], 62, 1.2], [pb[0], pb[1] + 2.4, 1.2]]);
  toRow.set([[s[0], s[1], 0.1], [s[0], 28.4, 0.1], [s[0], 27.9, 2], [s[0], rb[1] + 2.2, 2], [s[0], rb[1] + 2.2, 3.4]]);
  const draw = (now) => { toPage.draw(now); toRow.draw(now); parts.forEach((p) => p.draw(now)); };
  const S = (k, now) => {
    chips.forEach((c) => {
      const isSel = c === sel, isMoved = c === moved;
      if (isSel) c.to(now, { z: 1.4 + c.j * CP + (k >= 1 && k <= 3 ? LIFT : 0) });
      c.mark(k === 0 ? "" : k <= 3 ? (isSel ? "hi" : "lo") : isMoved ? "hi" : "lo");
    });
    // The recheck: the settled finding leaves "Details missing" and lands on top of "Met".
    if (k === 4) moved.to(now, { x: outs[0].c[0] - outs[2].c[0], y: outs[0].c[1] - outs[2].c[1], z: 1.4 + COUNT[0] * CP }, 300);
    else moved.to(now, { x: 0, y: 0, z: 1.4 + moved.j * CP });
    page.mark(k === 0 ? "hi" : "");
    page.boxes.forEach((b, r) => page.markCls(b, (k >= 2 && k <= 3 && r === 1) || (k === 4 && r === 2) ? "nf hi" : "nf lo"));
    led.rows.forEach((r, j) => r.mark(k === 3 && j === 1 ? "hi" : ""));
    toPage.to(now, k === 2 || k === 3 ? 1 : 0, k === 2 ? 150 : 0);
    toRow.to(now, k === 3 ? 1 : 0, k === 3 ? 150 : 0);
  };
  return story(ctx, [
    { cap: "Findings: five outcomes", apply: (now) => S(0, now) },
    { cap: "Select one finding", apply: (now) => S(1, now) },
    { cap: "It links to the page region", apply: (now) => S(2, now) },
    { cap: "And to the ledger row", apply: (now) => S(3, now) },
    { cap: "A recheck reruns only what changed", hold: 3000, apply: (now) => S(4, now) },
  ], draw);
};

// Candidate 4. Gate: a router with two exits. Public requests may go to a cloud LLM, confidential and
// unclassified ones go to the self-hosted rack. When the rack is down, a gate rises: the router fails closed.
VG_FIGURES.gate = (ctx) => {
  const sc = scene(ctx.svg, 2.55, [[-10, -6, -4], [92, -6, -4], [92, 66, -4], [-10, 66, -4], [0, 40, 38], [50, 0, 42]]);
  const parts = [plinth(sc, -10, -6, 92, 66, 10)];
  // Lanes on the floor and the uplink to the cloud, painted before the plates they join.
  const lanePriv = guide(sc), laneCloud = guide(sc), laneIn = guide(sc), up = guide(sc);
  lanePriv.set([25, 48, 0.1], [36, 48, 0.1]);
  laneCloud.set([48, 36, 0.1], [48, 14, 0.1]);
  laneIn.set([60, 48, 0.1], [88, 48, 0.1]);
  up.set([48, 14, 0.1], [48, 14, 32]);
  // The cloud: low round puffs of different sizes, back to front.
  const puffs = [[44, 4, 6, 2.5], [53, 0, 7, 3.5], [38, 12, 6, 2], [49, 11, 9, 5], [59, 9, 6, 3], [45, 19, 5, 2]]
    .sort((a, b) => a[0] + a[1] - b[0] - b[1])
    .map(([x, y, R, h]) => block(sc, x - R, y - R, x + R, y + R, 32, h, { r: R, b: 1.2, n: 10 }));
  // The rack: a tall cabinet with four blades on the face that looks at the router, each with a status light.
  const rack = block(sc, 0, 36, 22, 60, 0, 38, { r: 3 });
  const blades = [0, 1, 2, 3].map((k) => block(sc, 22, 39, 25, 57, 5 + k * 8.5, 4, { r: 1, b: 0.4 }));
  // A status light on each blade, painted after the rack and before the parts that pass in front of it.
  const lights = blades.map(() => flatDot(sc.g, sc.C, 0.9, "dot off"));
  const router = block(sc, 36, 36, 60, 60, 0, 6, { r: 6, b: 1.2 });
  const ports = [flatDot(sc.g, sc.C, 1.1, "dot off"), flatDot(sc.g, sc.C, 1.1, "dot off")];
  place(ports[0], sc.P(40, 48, 6)); place(ports[1], sc.P(48, 40, 6));
  const gate = block(sc, 66, 37, 68.4, 59, 0, 0.6, { r: 1.2, b: 0.4 });
  const ride = rider(1500);
  const token = block(sc, -5, -5, 5, 5, 0, 7, { r: 2.6, offset: (now) => ride.at(now) });
  const lid = block(sc, -3, -3, 3, 3, 7, 2.2, { r: 1.6, b: 0.5, offset: (now) => ride.at(now) });
  parts.push(...puffs, rack, ...blades, router, gate, token, lid);
  const START = [84, 48, 0], STOP = [76, 48, 0];
  const onRouter = [[64, 48, 0], [60, 48, 6], [48, 48, 6]];
  const pathRack = [START, ...onRouter, [36, 48, 6], [33, 48, 0], [30, 48, 0]];
  const pathCloud = [START, ...onRouter, [48, 36, 6], [48, 33, 0], [48, 20, 0]];
  lights.forEach((l, k) => place(l, sc.P(24.5, 42, 5 + k * 8.5 + 4)));
  const draw = drawAll(parts);
  const S = (k, now) => {
    lid.show(k !== 1);
    if (k === 0 || k === 3) ride.stay(START);
    if (k === 1) ride.go(now, pathCloud, 150);
    if (k === 2) ride.go(now, pathRack, 150);
    if (k === 4) ride.go(now, [START, STOP], 150);
    token.mark(k === 0 ? "hi" : "");
    lid.mark(k === 0 ? "hi" : "");
    puffs.forEach((p) => p.mark(k === 1 ? "hi" : k === 4 ? "lo" : ""));
    laneCloud.cls(k === 1 ? "nf hi" : "nf dash lo");
    up.cls(k === 1 ? "nf hi" : "nf dash lo");
    lanePriv.cls(k === 2 ? "nf hi" : "nf dash lo");
    laneIn.cls(k === 1 || k === 2 ? "nf" : "nf dash lo");
    dotCls(ports[0], k === 2 ? "dot" : "dot off");
    dotCls(ports[1], k === 1 ? "dot" : "dot off");
    rack.mark(k === 2 ? "hi" : k >= 3 ? "lo" : "");
    blades.forEach((b) => b.mark(k >= 3 ? "lo" : ""));
    lights.forEach((l) => dotCls(l, k >= 3 ? "dot off" : "dot"));
    blades.forEach((b, j) => b.to(now, { x: k >= 3 ? -2.6 : 0 }, k === 3 ? 80 * j : 0));
    gate.to(now, { h: k === 4 ? 15 : 0.6 }, k === 4 ? 500 : 0);
    gate.mark(k === 4 ? "hi" : "");
  };
  return story(ctx, [
    { cap: "Each request carries a label", apply: (now) => S(0, now) },
    { cap: "Public: may use a cloud LLM", apply: (now) => S(1, now) },
    { cap: "Confidential or unclassified: Llama 3.3 70B", apply: (now) => S(2, now) },
    { cap: "The self-hosted model goes down", apply: (now) => S(3, now) },
    { cap: "Fails closed: no cloud fallback", hold: 3000, apply: (now) => S(4, now) },
  ], draw);
};

// ---------------------------------------------------------------- host

export function mountVg(el, name, onStep) {
  HL.inject(document);
  el.setAttribute("data-hairline", name);
  el.setAttribute("role", "img");
  const svg = mk("svg", { viewBox: "0 0 400 320", "aria-hidden": "true" }, el);
  const stop = VG_FIGURES[name]({ stage: el, svg, read: (cap, k, n) => onStep && onStep(cap, k, n) });
  if (FORCE_MOTION) HL.setReducedMotion(false);
  return stop;
}
