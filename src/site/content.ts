// What the portfolio page shows, built from src/profile.ts.
//
// Names, descriptions, highlights, technologies, links, roles, education, and
// skills all come from the profile, so the page and the chat cannot drift apart.
// This file only adds presentation choices: the figure, the color category,
// the headline metric, and which highlights a card shows. Every metric below
// restates a number that the profile already holds.

import { PROFILE, type Project, type Role } from "../profile.ts";

export type Category = "eval" | "applied" | "backend" | "ml";

export const CATEGORIES: Record<Category, { label: string; color: string }> = {
  eval: { label: "Evaluation", color: "purple" },
  applied: { label: "Applied AI", color: "blue" },
  backend: { label: "Backend", color: "teal" },
  ml: { label: "ML", color: "orange" },
};

export interface Metric {
  value: number;
  decimals: number;
  suffix: string;
  label: string;
}

interface Presentation {
  figure: string;
  category: Category;
  /** Indexes into the project's highlights. */
  points: number[];
  metric?: Metric;
}

const repoOf = (p: Project) => p.repo.split("/").pop() ?? "";

const SHOW: Record<string, Presentation> = {
  "ai-model-benchmark": {
    figure: "probe", category: "eval", points: [0, 2],
    metric: { value: 43.3, decimals: 1, suffix: "%", label: "of estimated full-run tokens, averaged across 61 thresholds" },
  },
  postmortem: {
    figure: "evidence", category: "applied", points: [0, 1],
    metric: { value: 4, decimals: 0, suffix: " of 4", label: "synthetic incidents passed every check in offline replay. The builder alone passed 1." },
  },
  "concurrent-reservation": { figure: "nights", category: "backend", points: [0, 1] },
  "intelligence-copilot": {
    figure: "brief", category: "applied", points: [0, 1],
    metric: { value: 440, decimals: 0, suffix: "", label: "passing backend tests on the merged slice" },
  },
  "project-overrun-advisor": {
    figure: "waterfall", category: "ml", points: [1, 2],
    metric: { value: 50, decimals: 0, suffix: "+", label: "network-free tests behind reproducible CLI training" },
  },
  evaltrust: {
    figure: "pairs", category: "eval", points: [0, 1],
    metric: { value: 2, decimals: 0, suffix: " merged PRs", label: "LangSmith and Ragas export adapters" },
  },
  "portfolio-shell": { figure: "cascade", category: "applied", points: [1, 2] },
  "distributed-kv-store": { figure: "wal", category: "backend", points: [1] },
  "gpt-scratch": { figure: "backprop", category: "ml", points: [2] },
};

/** Featured order on the page. Featured projects not listed here follow in profile order. */
const FEATURED_ORDER = [
  "ai-model-benchmark", "postmortem", "concurrent-reservation", "intelligence-copilot",
  "project-overrun-advisor", "evaltrust", "portfolio-shell",
];

export interface ProjectCard {
  name: string;
  repo: string;
  url: string;
  status: Project["status"];
  line: string;
  points: string[];
  tech: string[];
  links: { label: string; url: string }[];
  figure?: string;
  category?: Category;
  metric?: Metric;
}

function card(p: Project): ProjectCard {
  const show = SHOW[repoOf(p)];
  const own = p.status !== "open-source";
  const links = [
    ...(p.links ?? []).filter((l) => l.demo).map((l) => ({ label: "Live demo", url: l.url })),
    { label: own ? "Repository" : "Upstream repository", url: `https://${p.repo}` },
    ...(p.links ?? []).filter((l) => !l.demo).map((l) => ({ label: sentence(l.label), url: l.url })),
  ].slice(0, 3);
  return {
    name: p.name,
    repo: repoOf(p),
    url: `https://${p.repo}`,
    status: p.status,
    line: p.description,
    points: (show?.points ?? [0, 1]).map((i) => p.highlights[i]).filter(Boolean),
    tech: p.technologies.filter((t) => t !== "LLM Evaluation"),
    links,
    figure: show?.figure,
    category: show?.category,
    metric: show?.metric,
  };
}

const sentence = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

const rank = (p: Project) => {
  const i = FEATURED_ORDER.indexOf(repoOf(p));
  return i < 0 ? FEATURED_ORDER.length : i;
};

export const FEATURED: ProjectCard[] = PROFILE.projects
  .filter((p) => p.status === "featured" || p.status === "open-source")
  .sort((a, b) => rank(a) - rank(b))
  .map(card);

export const IN_PROGRESS: ProjectCard[] = PROFILE.projects.filter((p) => p.status === "in-progress").map(card);

export const EARLIER: ProjectCard[] = PROFILE.projects.filter((p) => p.status === "additional").map(card);

// ---------------------------------------------------------------- roles

export interface RoleCard {
  role: Role;
  current: boolean;
  key?: { value: string; label: string };
  /** Shown at once. The rest go behind a "more" toggle. */
  lead: string[];
  more: string[];
}

// The headline number for each role, restated from its achievements.
const ROLE_KEYS: Record<string, { value: string; label: string; source: RegExp }> = {
  "Virtual Gold": { value: "1,800+", label: "tests in CI on the compliance app", source: /1,800\+ tests/ },
  "Connyct - CampusAI": { value: "<2 s", label: "latency target met in team testing", source: /sub-two-second latency target/ },
  "UMD Community Preservation Trust": { value: "15K+", label: "member community the platform was built for", source: /15K\+ member/ },
  "IQVIA (Fortune 250)": { value: "55→95%", label: "regulatory Q&A extraction accuracy", source: /55% to 95%/ },
};

export const ROLES: RoleCard[] = PROFILE.experience.map((role) => {
  const key = ROLE_KEYS[role.company];
  // A key number shows only while the role's own achievements still state it.
  const holds = key && role.achievements.some((a) => key.source.test(a));
  return {
    role,
    current: /present/i.test(role.dates),
    key: holds ? { value: key.value, label: key.label } : undefined,
    lead: role.achievements.slice(0, 3),
    more: role.achievements.slice(3),
  };
});

/** The year of the earliest role, for the hero. */
export const SINCE = (() => {
  const years = PROFILE.experience.map((r) => Number(r.dates.match(/\b(19|20)\d{2}\b/)?.[0] ?? 9999));
  return Math.min(...years);
})();

// ---------------------------------------------------------------- skills

const SKILL_VIEW: Record<string, { label: string; figure: string; order: number }> = {
  "ml / ai": { label: "AI and ML", figure: "sieve", order: 0 },
  backend: { label: "Backend", figure: "relay", order: 1 },
  "languages & databases": { label: "Languages and data", figure: "cabinet", order: 2 },
  "cloud & tools": { label: "Cloud and tools", figure: "branches", order: 3 },
};

export const SKILLS = PROFILE.skills
  .map((g) => ({ ...g, view: SKILL_VIEW[g.label] ?? { label: sentence(g.label), figure: "stack", order: 9 } }))
  .sort((a, b) => a.view.order - b.view.order);

// ---------------------------------------------------------------- contact

const contact = (label: string) => PROFILE.contacts.find((c) => c.label === label);
export const EMAIL = contact("email")?.value ?? "";
export const GITHUB = contact("github")?.href ?? "";
export const LINKEDIN = contact("linkedin")?.href ?? "";

/** URLs the page may turn into links inside a chat answer. Model text never adds new ones. */
export const KNOWN_URLS = new Set([
  ...PROFILE.projects.flatMap((p) => [`https://${p.repo}`, ...(p.links ?? []).map((l) => l.url)]),
  ...PROFILE.contacts.flatMap((c) => (c.href ? [c.href] : [])),
]);
