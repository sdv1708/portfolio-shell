// Canonical public profile data.
//
// Keep personal facts in this file only. The terminal commands, offline FAQ,
// and every LLM backend consume this same object so they cannot drift apart.

export interface ContactItem {
  label: string;
  value: string;
  href?: string;
}

export interface SkillGroup {
  label: string;
  items: string[];
}

export type ProjectStatus =
  | "featured"
  | "open-source"
  | "in-progress"
  | "additional";

export interface ProjectLink {
  label: string;
  url: string;
  demo?: boolean;
}

export interface Project {
  name: string;
  repo: string;
  status: ProjectStatus;
  role?: string;
  links?: ProjectLink[];
  technologies: string[];
  description: string;
  highlights: string[];
}

export interface Role {
  company: string;
  title: string;
  dates: string;
  location: string;
  context?: string;
  achievements: string[];
}

export interface Education {
  degree: string;
  institution: string;
  graduation: string;
}

export interface Profile {
  updatedAt: string;
  fullName: string;
  preferredName: string;
  headline: string;
  location: string;
  currentFocus: string;
  personalProject: string;
  summary: string;
  workAuthorization: string;
  targetRoles: { title: string; evidence: string; project: string }[];
  contacts: ContactItem[];
  skills: SkillGroup[];
  projects: Project[];
  experience: Role[];
  education: Education[];
}

export const PROFILE: Profile = {
  updatedAt: "2026-12-19",
  fullName: "Sanjay Dari Veerabasappa",
  preferredName: "Sanjay",
  headline: "applied AI and backend engineer",
  location: "Open to work across the US",
  currentFocus:
    "building a move-in compliance review application at Virtual Gold as the sole engineer. " +
    "Each finding links to the exact PDF region or ledger row behind it, and missing evidence " +
    "is flagged instead of guessed.",
  personalProject: "turning a motorcycle into a café racer.",
  summary:
    "Applied AI and backend engineer who builds systems that let people check an AI result " +
    "against its evidence: deterministic rule engines, evaluation pipelines, retrieval services, " +
    "event-driven backends, and traceable document review. Currently builds a compliance " +
    "review application at Virtual Gold.",
  workAuthorization: "US work authorization through OPT",
  // Order reflects the strength of the examples, not a ranking of job preferences.
  targetRoles: [
    {
      title: "Applied AI Engineer",
      evidence:
        "At Connyct, Sanjay shipped a recommendation service that retrieved results with " +
        "Elasticsearch and used Amazon Bedrock to generate answers. He added checks for " +
        "relevance, unsupported claims, and latency before release.",
      project: "Executive Intelligence Copilot",
    },
    {
      title: "Backend Engineer",
      evidence:
        "At IQVIA, he built FastAPI services backed by PostgreSQL for roughly 100,000 " +
        "payment records a month. He also built retry and dead-letter handling for Azure Service Bus.",
      project: "Concurrent Reservation API",
    },
    {
      title: "ML Infrastructure Engineer",
      evidence:
        "His strongest example is model evaluation. In Performance & Quality Lab, he tested " +
        "when a smaller benchmark could support a release decision and when the full run was necessary.",
      project: "Performance & Quality Lab",
    },
  ],
  contacts: [
    {
      label: "email",
      value: "reach.sdv1708@gmail.com",
      href: "mailto:reach.sdv1708@gmail.com",
    },
    {
      label: "email (alt)",
      value: "sanjaydv@umd.edu",
      href: "mailto:sanjaydv@umd.edu",
    },
    {
      label: "linkedin",
      value: "linkedin.com/in/sanjay-dv/",
      href: "https://linkedin.com/in/sanjay-dv/",
    },
    {
      label: "github",
      value: "github.com/sdv1708",
      href: "https://github.com/sdv1708",
    },
    { label: "location", value: "Open to work across the US" },
  ],
  skills: [
    {
      label: "languages & databases",
      items: [
        "Python",
        "Java",
        "TypeScript",
        "SQL",
        "PostgreSQL",
        "MySQL",
        "Redis",
        "Elasticsearch",
        "Pinecone",
      ],
    },
    {
      label: "backend",
      items: [
        "FastAPI",
        "Flask",
        "SQLAlchemy",
        "Microservices",
        "Kafka",
        "Airflow",
      ],
    },
    {
      label: "ml / ai",
      items: [
        "LLMs",
        "Retrieval-Augmented Generation (RAG)",
        "OCR",
        "FAISS",
        "LangChain",
        "LangGraph",
        "PyTorch",
        "Scikit-learn",
        "Hugging Face",
        "DeepEval",
        "AWS Bedrock",
        "MCP",
        "Ollama",
        "vLLM",
        "NetworkX",
      ],
    },
    {
      label: "cloud & tools",
      items: [
        "AWS",
        "AWS ECS",
        "Azure",
        "Azure Functions",
        "Azure Service Bus",
        "Azure Blob Storage",
        "Docker",
        "Kubernetes",
        "CI/CD",
        "Linux",
        "Prompt Engineering",
        "Claude Code",
        "Cursor",
      ],
    },
  ],
  projects: [
    {
      name: "Performance & Quality Lab",
      repo: "github.com/sdv1708/ai-model-benchmark",
      status: "featured",
      role: "Creator",
      links: [
        {
          label: "live Performance Studio",
          demo: true,
          url: "https://ai-model-quality-challenge-rho.vercel.app/",
        },
        {
          label: "recorded benchmark results",
          url: "https://github.com/sdv1708/ai-model-benchmark/blob/main/docs/results.md",
        },
        {
          label: "EvalScope pruning extension",
          url: "https://github.com/sdv1708/evalscope-pruning",
        },
      ],
      technologies: [
        "Python",
        "FastAPI",
        "React",
        "TypeScript",
        "EvalScope",
        "Playwright",
      ],
      description:
        "A model-selection lab with a live app for comparing inference-performance " +
        "projections and a separate research pipeline for testing cheaper benchmark decisions.",
      highlights: [
        "Built Performance Studio to compare Excel projections on matching workload " +
          "configurations and explain GO, NO GO, or NEEDS DATA decisions across throughput, " +
          "latency, context, and cost. Analyzed 77 workbooks across 11 anonymous models.",
        "Replayed a frozen two-stage policy on 28 public LiveCodeBench models. A 63-of-315 " +
          "question probe with full-set fallback averaged 43.3% of estimated full-run tokens " +
          "across 61 thresholds. Of 1,708,000 replayed decisions, 601 differed from the full-set result.",
        "In a 1,055-question follow-up at a 0.70 threshold, the 211-question probe made " +
          "82.7% of decisions on its own. With fallback, the policy used 33.8% of the questions " +
          "on average and made one wrong decision in 28,000 offline decisions.",
        "Reconstructed six full benchmark scores from saved grades and built native " +
          "LiveCodeBench and AA-LCR pruning adapters for EvalScope. The tested fixed subsets " +
          "failed at least one score-estimation gate, so both adapters default to full retention.",
        "Regraded 300 saved AA-LCR answers five times to measure judge repeatability and " +
          "checked how a prompt change shifted verdicts. The published cost figures come " +
          "from offline replay and use estimated tokens or question counts.",
      ],
    },
    {
      name: "PostMortem AI",
      repo: "github.com/sdv1708/postmortem",
      status: "featured",
      role: "Creator",
      links: [
        {
          label: "hosted incident review demo",
          demo: true,
          url: "https://postmortem-frontend-euyq.onrender.com/incidents",
        },
        {
          label: "multi-pass evaluation and baseline",
          url: "https://github.com/sdv1708/postmortem/pull/52",
        },
        {
          label: "results and engineering retrospective",
          url: "https://github.com/sdv1708/postmortem/blob/main/docs/LEARNINGS.md",
        },
      ],
      technologies: [
        "FastAPI",
        "Next.js",
        "TypeScript",
        "SQLAlchemy",
        "PostgreSQL",
        "Playwright",
      ],
      description:
        "An incident review application that turns logs, traces, and deployment notes into " +
        "a cited draft and lets a human finalize the root cause.",
      highlights: [
        "Built a six-stage pipeline with immutable, line-addressable evidence, exact quote " +
          "checks, and separate claim-support verification. Unsupported claims are labeled " +
          "as assumptions.",
        "A separate falsifier challenges candidate causes with counterevidence and gaps. " +
          "A human finalizes the conclusion and can later append a superseding one.",
        "In offline replay, the multi-pass pipeline passed all checks on four synthetic " +
          "incidents. The builder alone passed one. Three cases explicitly required challenges, " +
          "and both versions declined to assign a cause when evidence was sparse.",
      ],
    },
    {
      name: "Executive Intelligence Copilot",
      repo: "github.com/sdv1708/intelligence-copilot",
      status: "featured",
      role: "Creator",
      links: [
        {
          label: "FastAPI and React migration",
          url: "https://github.com/sdv1708/intelligence-copilot/pull/5",
        },
        {
          label: "pasted-note identity and retry",
          url: "https://github.com/sdv1708/intelligence-copilot/pull/6",
        },
      ],
      technologies: [
        "Python",
        "FastAPI",
        "React",
        "TypeScript",
        "LangGraph",
        "RAG",
        "FAISS",
        "SQLite",
      ],
      description:
        "A meeting intelligence app that turns uploaded documents and notes into cited " +
        "executive briefs, open actions, timed agendas, and follow-up Q&A.",
      highlights: [
        "Runs topic-specific LangGraph searches in parallel against a per-meeting FAISS " +
          "index. The brief and Q&A show source citations and traces, including specialist " +
          "findings and failed inquiries.",
        "Migrated Streamlit to FastAPI and React with a typed client, versioned SQLite brief " +
          "history, JSON and Markdown exports, and recurring action items carried forward " +
          "when meeting titles match.",
        "Uses stable SQLite chunk IDs as FAISS vector IDs and a per-meeting lock to serialize " +
          "index writes, deletions, and retrieval backfill.",
        "Gives each pasted note a separate ID and preserves title and text after failed " +
          "ingestion so the user can retry. The merged slice recorded 440 passing backend " +
          "tests and a browser check.",
      ],
    },
    {
      name: "Overrun Advisor",
      repo: "github.com/sdv1708/project-overrun-advisor",
      status: "featured",
      role: "Creator",
      technologies: [
        "Python",
        "XGBoost",
        "Scikit-learn",
        "SHAP",
        "Streamlit",
        "Pytest",
      ],
      description:
        "A reproducible ML system that forecasts software-project effort variance, explains " +
        "individual predictions with SHAP, and converts the strongest risk signals into " +
        "concrete mitigation advice.",
      highlights: [
        "Packages data preparation, feature engineering, training, evaluation, explanation, " +
          "and advice generation as reusable Python modules behind a thin Streamlit UI.",
        "Measures performance only against held-out real projects and documents that the " +
          "available dataset contains too few true overruns for broad production claims.",
        "Evaluates synthetic augmentation across repeated splits and disables harmful " +
          "configurations instead of presenting inflated results.",
        "Provides reproducible CLI training, persisted metrics, SHAP visualizations, and more " +
          "than 50 network-free tests.",
      ],
    },
    {
      name: "Concurrent Reservation API",
      repo: "github.com/sdv1708/concurrent-reservation",
      status: "featured",
      role: "Creator",
      links: [
        {
          label: "merged Stay Inventory refactor",
          url: "https://github.com/sdv1708/concurrent-reservation/pull/1",
        },
        {
          label: "PostgreSQL concurrency tests",
          url: "https://github.com/sdv1708/concurrent-reservation/actions/runs/44661911551",
        },
        {
          label: "expired-hold handling PR",
          url: "https://github.com/sdv1708/concurrent-reservation/pull/3",
        },
      ],
      technologies: [
        "FastAPI",
        "SQLAlchemy",
        "PostgreSQL",
        "Stripe",
        "JWT",
        "Pytest",
      ],
      description:
        "A hotel booking API that coordinates nightly inventory holds and Stripe payment " +
        "confirmation under concurrent requests.",
      highlights: [
        "Centralized stay availability and count changes in a Stay Inventory module. " +
          "PostgreSQL locks every occupied night in date order before checking capacity, " +
          "and the hold and booking commit together.",
        "Locks the booking row during Stripe confirmation so duplicate deliveries cannot " +
          "book rooms twice. Added a dry-run, idempotent repair for legacy checkout-night counts.",
        "Tested two guests competing for the last room on PostgreSQL 16. Automatic hold " +
          "expiry and late payment handling are proposed in a separate pull request.",
      ],
    },
    {
      name: "Portfolio Shell",
      repo: "github.com/sdv1708/portfolio-shell",
      links: [{ label: "live portfolio", url: "https://portfolio-shell.dvsanjay9.workers.dev/", demo: true }],
      status: "featured",
      role: "Creator",
      technologies: [
        "TypeScript",
        "Vite",
        "Cloudflare Workers",
        "Workers AI",
        "Gemini Nano",
        "WebLLM",
      ],
      description:
        "This site: a framework-free portfolio with hand-drawn line figures for each project " +
        "and an AI assistant that answers from the same profile data as the page.",
      highlights: [
        "Renders every project, role, and skill from one profile file, with animated line " +
          "figures drawn on the hairline kernel. The original terminal version stays at /terminal.html.",
        "Ranks profile entries for each question with BM25 and keeps recent turns in memory for " +
          "follow-ups. Uses Cloudflare Workers AI (GLM-4.7-Flash), Gemini Nano, or offline answers.",
        "Answers facts such as work authorization, location, and demo links with fixed text, so " +
          "a model cannot guess them wrong.",
        "Deploys the static application and AI endpoint together through a Cloudflare Worker and GitHub Actions.",
      ],
    },
    {
      name: "EvalTrust",
      repo: "github.com/k-dickinson/evaltrust",
      status: "open-source",
      role: "Open-source contributor",
      links: [
        {
          label: "merged LangSmith adapter PR #62",
          url: "https://github.com/k-dickinson/evaltrust/pull/62",
        },
        {
          label: "merged Ragas adapter PR #77",
          url: "https://github.com/k-dickinson/evaltrust/pull/77",
        },
      ],
      technologies: ["Python", "Pytest", "LangSmith", "Ragas", "LLM Evaluation"],
      description:
        "An open-source auditor for determining whether LLM evaluation results have enough " +
        "statistical evidence to support model-selection and release decisions.",
      highlights: [
        "Merged LangSmith PR #62 imports run exports, uses reference example IDs for pairing, " +
          "and averages available feedback scores per example.",
        "Merged Ragas PR #77 imports result exports, recognizes known metrics such as faithfulness " +
          "and context precision, and averages usable values per row.",
        "Integrated detection ahead of generic adapters and added tests for routing, format " +
          "collisions, skipped rows, and empty exports. Users can compare two native exports " +
          "through the existing CLI.",
      ],
    },
    {
      name: "Supply OS",
      repo: "github.com/sdv1708/supply-os-demo",
      status: "additional",
      technologies: ["Python", "FastAPI", "Pydantic", "SQLite"],
      description:
        "A supply planning prototype that shows how a supplier delay or promotion affects " +
        "stock across two distribution centers. A planner approves changes before they take effect.",
      highlights: [
        "Checks proposed delivery dates against quotes from supplier emails and previews " +
          "inventory transfers using lead times and available stock.",
        "Includes 24 evaluation cases covering ambiguous dates, product selection, prompt " +
          "injection, and attempts to approve a plan after inventory has changed.",
      ],
    },
    {
      name: "Distributed Key-Value Store",
      repo: "github.com/sdv1708/distributed-kv-store",
      status: "in-progress",
      role: "Creator",
      links: [
        {
          label: "write-ahead log and crash recovery PR",
          url: "https://github.com/sdv1708/distributed-kv-store/pull/14",
        },
        {
          label: "storage and distributed design",
          url: "https://github.com/sdv1708/distributed-kv-store/issues/1",
        },
      ],
      technologies: [
        "Python",
        "Write-Ahead Logging",
        "CRC32",
        "Hypothesis",
        "Pytest",
      ],
      description:
        "A working durable single-node key-value engine in Python, built as the foundation " +
        "for a distributed store.",
      highlights: [
        "Implemented a byte-oriented get/put/delete API and kvctl CLI. A single writer appends " +
          "each mutation to a CRC32-checked WAL before it changes the memtable.",
        "Replays intact records and truncates a damaged tail on startup. Tested recovery " +
          "after forcibly killing the CLI in all three fsync modes and checked randomized " +
          "writes, deletes, and restarts against a dictionary with Hypothesis.",
        "Prototyped quorum reads and writes and vector-clock conflict detection. SSTables, " +
          "Bloom filters, and compaction are planned for the storage engine.",
      ],
    },
    {
      name: "GPT from Scratch",
      repo: "github.com/sdv1708/gpt-scratch",
      status: "in-progress",
      role: "Creator",
      technologies: ["Python", "NumPy", "PyTorch"],
      description:
        "An in-progress bottom-up implementation of neural-network and transformer " +
        "fundamentals, beginning with manually derived gradients before introducing PyTorch.",
      highlights: [
        "Implements gradient descent, activations, numerically stable softmax and loss " +
          "functions, explicit backpropagation, multilayer perceptrons, and weight initialization.",
        "Implements LayerNorm, BatchNorm, and RMSNorm with attention to training and inference " +
          "behavior.",
        "Work on attention and transformer blocks is underway. Tokenization, training, " +
          "and text generation are planned.",
      ],
    },
    {
      name: "Data Structures & Algorithms",
      repo: "github.com/sdv1708/data-structures-algorithms",
      status: "additional",
      technologies: ["Python", "NeetCode"],
      description:
        "A synced archive of 349 Python submissions across 145 algorithm problems. " +
        "Eighty-two problems have multiple saved submissions.",
      highlights: [
        "Practiced graph traversal and dependency analysis, dynamic programming, backtracking, " +
          "heaps, binary search, and from-scratch hash tables.",
        "Combined trie prefix pruning with board DFS in Word Search II and used layered " +
          "leaf removal to find the roots of minimum-height trees.",
        "Compared memoized search with bottom-up knapsack in Last Stone Weight II and " +
          "reachable-sum sets with a two-dimensional table in Partition Equal Subset Sum.",
      ],
    },
    {
      name: "Curb-IQ",
      repo: "github.com/sdv1708/curb-IQ",
      status: "additional",
      role: "Creator",
      technologies: ["Python", "Scikit-learn", "Streamlit", "BigQuery", "Replicate"],
      description:
        "A dynamic parking-management prototype that predicts Seattle parking prices from " +
        "occupancy and time patterns, then applies demand-aware surge-pricing rules.",
      highlights: [
        "Uses roughly one million public SDOT occupancy records with temporal, location, and " +
          "occupancy-rate feature engineering.",
        "Combines a training pipeline, simulated streaming, an interactive dashboard, BigQuery " +
          "persistence, and a hosted inference endpoint.",
      ],
    },
    {
      name: "Predictive Pantry",
      repo: "github.com/sdv1708/predictive-pantry",
      status: "additional",
      role: "Creator",
      technologies: ["Python", "Pandas", "Scikit-learn", "SHAP", "Jupyter"],
      description:
        "An Instacart market-basket analysis that predicts which previously purchased products " +
        "a customer is likely to reorder.",
      highlights: [
        "Explores more than three million grocery orders and engineers behavioral features " +
          "around basket position, order cadence, departments, and aisles.",
        "Compares interpretable and ensemble classifiers and uses SHAP to identify the strongest " +
          "drivers of repeat purchasing.",
      ],
    },
    {
      name: "Literacy Insights",
      repo: "github.com/sdv1708/literacy-insights",
      status: "additional",
      role: "Creator",
      technologies: [
        "Python",
        "Pandas",
        "Statsmodels",
        "Scikit-learn",
        "Jupyter",
      ],
      description:
        "A global education analysis that studies the socioeconomic predictors of adult " +
        "literacy while treating multicollinearity as a first-class modeling problem.",
      highlights: [
        "Uses OLS diagnostics and variance inflation factors to expose unstable coefficients " +
          "before comparing Ridge, Lasso, random forest, and gradient-boosting alternatives.",
        "Connects the resulting feature importance to education access, fertility, technology, " +
          "and policy-oriented interpretation.",
      ],
    },
  ],
  experience: [
    {
      company: "Virtual Gold",
      title: "Software Engineer - AI",
      dates: "Aug 2026 - Present",
      location: "Remote, USA",
      context:
        "Virtual Gold is a data and AI company founded by Inderpal Bhandari, the former " +
        "Global Chief Data Officer of IBM.",
      achievements: [
        "Designed and built, as the sole engineer, a move-in compliance review application " +
          "(FastAPI, React 19, TypeScript) for a property-management client. It reads lease PDFs, " +
          "reconciles them with ledger records, and tests them against versioned rules. Each " +
          "finding links to the exact PDF region or ledger row behind it.",
        "Built a dependency-free Python rule engine with three-valued logic, SHA-256-pinned " +
          "rule releases, and a decision trace for each finding. Missing evidence gives " +
          "\"Details missing\" and names the missing fact instead of a guess.",
        "Built a template-based PDF reading pipeline (pdfplumber, pypdfium2) that records an " +
          "evidence box for every value and caches readings by document and template digest. " +
          "Designed, but not yet built, selective vision-model reading for hard page regions.",
        "Shipped 31 PRs with an AI-agent workflow (ADRs, vertical-slice tickets, Claude Code, " +
          "Codex review) behind an OpenAPI 3.1 contract with 55 operations and CI over 1,800+ tests.",
        "Prototyped a FastAPI orchestration layer that routes confidential workflows between " +
          "self-hosted Llama 3.3 70B (Ollama, vLLM) and cloud LLMs through MCP tool calls. It " +
          "fails closed when the private model is unavailable.",
        "Built a financial research workflow that combines regulatory filings, real-time market " +
          "data, Pinecone retrieval, Serper search, and NetworkX relationship analysis.",
      ],
    },
    {
      company: "Connyct - CampusAI",
      title: "Software Engineer Intern - AI",
      dates: "Sep 2025 - Dec 2025",
      location: "New York, USA / Remote",
      achievements: [
        "Shipped a retrieval-augmented recommendation service on AWS with Amazon Bedrock, " +
          "Elasticsearch vector retrieval, Redis caching, S3, DynamoDB, and multi-signal ranking. " +
          "It met the sub-two-second latency target in team testing.",
        "Established the initial LLM evaluation pipeline: a 60-example golden set, DeepEval " +
          "checks for relevance, groundedness, hallucination risk, latency, and cost, and CI/CD " +
          "regression gates that blocked a failing change.",
      ],
    },
    {
      company: "UMD Community Preservation Trust",
      title: "Software Development Engineer",
      dates: "Feb 2025 - Dec 2025",
      location: "College Park, Maryland, USA",
      achievements: [
        "Led backend development on a five-person team. Built Flask APIs and React integrations " +
          "with MySQL, JWT authentication, and role-based access for a rental and administration " +
          "platform built for a 15K+ member university community.",
        "Served as a technical point of contact on client calls. Turned feature requests into " +
          "Flask and React workflows and explained deployment changes as the platform digitized " +
          "paper and email workflows.",
      ],
    },
    {
      company: "IQVIA (Fortune 250)",
      title: "Software Development Engineer - AI & Backend",
      dates: "Mar 2022 - Jul 2024",
      location: "North Carolina, USA",
      context:
        "IQVIA Regulatory Intelligence covers 350K+ regulatory documents across 110+ countries, " +
        "regions, and international organizations.",
      achievements: [
        "Improved regulatory Q&A extraction accuracy from approximately 55% to 95% by moving " +
          "an internal NER workflow to GPT-3.5 on Azure Functions and Blob Storage.",
        "Built rules-based filtering that kept receipts, unsupported languages, and irrelevant " +
          "files out of Q&A extraction, and developed topic-modeling, Elasticsearch search, and " +
          "Excel export features.",
        "Restored accurate search results by correcting Elasticsearch filter logic and tracing " +
          "a frontend response-handling defect with the frontend engineer.",
        "Streamed historical documents into Azure Blob Storage in chunks, with bounded memory, " +
          "timeouts, and failure handling.",
        "For the payments platform, added OCR and confidence-based routing (Tesseract, OpenCV, " +
          "regex) to an Airflow pipeline for Mandarin invoices. About 30% of tested documents " +
          "skipped Donut inference.",
        "Built Azure Service Bus components with retries and dead-letter handling and a webhook " +
          "that triggered downstream extraction after digitization. Observed throughput reached " +
          "roughly 3K messages per second.",
        "Built FastAPI and SQLAlchemy services backed by PostgreSQL for roughly 100K monthly " +
          "payment records, delivering transaction totals, outstanding balances, and revenue KPIs.",
        "Operated AKS-hosted services with Kubernetes, Helm, and Azure Container Registry, and " +
          "reduced unnecessary Azure spend by finding and decommissioning a redundant environment.",
      ],
    },
  ],
  education: [
    {
      degree: "Master of Science in Information Systems",
      institution: "University of Maryland, Robert H. Smith School of Business",
      graduation: "Jan 2026",
    },
    {
      degree: "Bachelor of Science in Electronics Engineering",
      institution: "PES University",
      graduation: "May 2022",
    },
  ],
};

export function introduction(voice: "first" | "third"): string {
  const first = voice === "first";
  const subject = first ? "I’m" : "He’s";
  const identity = first ? `I’m ${PROFILE.fullName},` : `${PROFILE.fullName} is`;
  return [
    `${identity} an ${PROFILE.headline}. ${PROFILE.location}.`,
    `${subject} ${PROFILE.currentFocus}`,
    `Outside work, ${first ? "I’m" : "he’s"} ${PROFILE.personalProject}`,
  ].join("\n\n");
}
