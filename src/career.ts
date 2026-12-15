import { PROFILE } from "./profile.ts";

export const roleEvidence = PROFILE.targetRoles
  .map(role => `- ${role.title} — ${role.evidence}`).join("\n");

const opportunities = /\b(roles?|positions?|jobs?|opportunities|careers?|teams?)\b/;
const fit = /\b(fit|fits|match|matches|suit|suits|suited|suitable|qualified|qualify|recommend|recommendations|excel|thrive|ideal|best|strongest|good at|consider|apply|target|targeting|looking for|open to|interested in|seeking|pursue)\b/;
const pitch = /\b(hire (him|sanjay|you)|hiring|shortlist|candidate|bring to the team|strengths|strongest skills|best skills|stand out|sets him apart)\b/;
const tracks: Record<string, RegExp> = {
  "Applied AI Engineer": /\b(applied ai|ai engineer|llm|rag)\b/,
  "Backend Engineer": /\b(back ?end|api engineer)\b/,
  "ML Infrastructure Engineer": /\b(ml infra\w*|mlops|model evaluation)\b/,
};

export function isFitQuestion(q: string) {
  return (opportunities.test(q) && fit.test(q)) ||
    (pitch.test(q) && !/\b(how|contact|reach|email)\b/.test(q)) ||
    /\b(good fit|best suited|well suited|suitable for|what is he good at|where would he fit)\b/.test(q);
}

export function careerAnswer(q: string, previous?: string, answer?: string): string | undefined {
  const roles = PROFILE.targetRoles;
  const specific = roles.filter(role => tracks[role.title]?.test(q));
  const followUp = previous && (isFitQuestion(previous) || answer?.includes("stands out") || answer?.includes("is a good match"));
  if (followUp && /\b(project|code sample|example)\b/.test(q) && /\b(that|this|one|role)\b/.test(q)) {
    const match = specific[0] ?? roles.find(role => answer?.startsWith(role.title.toLowerCase())) ?? roles.find(role => tracks[role.title]?.test(previous)) ?? roles[0];
    const project = PROFILE.projects.find(p => p.name === match.project);
    if (project) return `Start with ${project.name}. ${project.highlights[0]}\n\nhttps://${project.repo}`;
  }
  if (!isFitQuestion(q) && !(followUp && (/\b(strongest|first|second|third|which one)\b|^why$/.test(q) || (specific.length && q.startsWith("what about"))))) {
    return;
  }
  // A detailed job description or an unlisted specialization needs a comparison
  // against the evidence, not an unconditional recommendation.
  if (/\b(manager|director|leadership|managing|people management)\b/.test(q)) {
    return "Sanjay led backend development for a University of Maryland rental portal. " +
      "That’s evidence of technical ownership. His portfolio doesn’t establish experience " +
      "managing direct reports, hiring, or running performance reviews.";
  }
  if (q.length > 145 || /\b(senior|staff|principal|junior|intern|compare|gaps?|weaknesses|missing|requirements|years|salary|remote)\b/.test(q)) return;
  if (/\b(front ?end|mobile|designer|scientist|devops|analyst|sales|security|android|ios|researcher)\b/.test(q)) return;
  if (specific.length === 1) {
    const role = specific[0];
    return `${role.title} is a good match. ${role.evidence}\n\nFor a code example, look at ${role.project}.`;
  }
  if (followUp && /\b(first|second|third|strongest|best|which one)\b|^why$/.test(q)) {
    const role = roles[q.includes("second") ? 1 : q.includes("third") ? 2 : 0];
    if (role === roles[0]) {
      return "Applied AI Engineer stands out because Sanjay has experience building AI features and checking their accuracy. " +
        "At Connyct, he tested whether answers matched the retrieved evidence. At Virtual Gold, he’s designing " +
        "a workflow that lets reviewers correct a misread field and rerun checks. A project to explore is " +
        role.project + ".";
    }
    return `${role.title} stands out. ${role.evidence}\n\nA project to explore is ${role.project}.`;
  }
  if (opportunities.test(q) && /\b(looking for|open to|seeking|targeting|interested in)\b/.test(q)) {
    return "Sanjay is open to these US roles:\n\n" + roles.map(r => "- " + r.title).join("\n");
  }
  if (/\b(skills|strengths|good at|stand out|sets him apart)\b/.test(q)) {
    return "His strongest skills are building retrieval systems, designing reliable APIs, and testing model quality.\n\n" +
      roles.map(role => "- " + role.evidence).join("\n");
  }
  return "Sanjay’s strongest fit is applied AI engineering, especially on a team that owns both retrieval and backend services.\n\n" + roleEvidence;
}

// Count each calendar month only once. A university role and an internship
// overlapped, and exact days and hours aren't available.
export function experienceDuration(): string {
  const asOf = new Date(PROFILE.updatedAt);
  const monthNumber = (date: string) => {
    if (date === "Present") return asOf.getUTCFullYear() * 12 + asOf.getUTCMonth();
    const [month, year] = date.split(" ");
    return Number(year) * 12 + "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ").indexOf(month);
  };
  const months = new Set<number>();
  for (const role of PROFILE.experience) {
    const [start, end] = role.dates.split(" - ").map(monthNumber);
    for (let m = start; m <= end; m++) months.add(m);
  }
  const years = Math.floor(months.size / 12);
  const through = asOf.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
  return `About ${years} years and ${months.size % 12} months through ${through}. ` +
    "That counts distinct calendar months across listed roles, including the internship. " +
    "Overlapping months count once. Exact full-time tenure isn’t documented.";
}
