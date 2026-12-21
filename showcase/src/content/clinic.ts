import type { DuskModuleHue } from "../lib/palette";

export interface ClinicModule {
  slug: string;
  index: string;
  title: string;
  category: string;
  year: string;
  summary: string;
  overview: string;
  client: string;
  discipline: string;
  metric: string;
  status: "LIVE" | "STANDBY" | "LOGGED";
  buildStatus: string;
  hue: DuskModuleHue;
  highlights: string[];
  codeSnippet: string;
  stills: { label: string; caption: string; tone: DuskModuleHue | "neutral" }[];
  videoLabel: string;
  links: { label: string; href: string }[];
}

export const STUDIO = {
  name: "FlakeClinic",
  version: "v2.0",
  tagline: "Autonomous Overnight Test Reliability",
  description:
    "An autonomous five-agent repair clinic that stress-hunts flaky tests inside isolated Linux containers, cures root races in git worktrees, proves determinism, and delivers a candid Morning Report.",
  liveAppUrl: "/app/#agents",
  githubUrl: "https://github.com/Sswastik60/NightShiftHackathon",
  ticker: [
    { date: "DEC 19", text: "FlakeClinic v2.0 interactive showcase online" },
    { date: "DEC 19", text: "Isolated Docker sandbox verified — 5/12 flaky detected" },
    { date: "DEC 18", text: "SonarQube Cloud Quality Gate OK — 0 bugs, 0 vulnerabilities" },
    { date: "DEC 18", text: "SIGKILL mid-surgery checkpoint recovery verified via Omega" },
    { date: "DEC 17", text: "Isolated worker sandbox & AST guard deployed" }
  ]
} as const;

export const CLINIC_MODULES: ClinicModule[] = [
  {
    slug: "chaos-scout",
    index: "01",
    title: "Chaos Scout",
    category: "STRESS RUNNER",
    year: "v2.0",
    summary:
      "Hunts intermittent failures by shuffling test order and running N× randomized stress sweeps inside a zero-network Linux sandbox.",
    overview:
      "Single CI runs miss timing races. Chaos Scout executes every discovered JS/TS and Python test suite repeatedly with shuffled ordering and randomized jitter markers inside flakeclinic-worker:1 (--read-only --network=none). Suites that pass every time are marked Clean; suites that fail 0/N times are flagged as deterministic product bugs and never patched blindly.",
    client: "FlakeClinic v2.0",
    discipline: "Chaos Reproduction",
    metric: "1/10 → Flagged Flaky",
    status: "LIVE",
    buildStatus: "Hackathon build",
    hue: "emerald",
    highlights: [
      "Supports Node test runner, Vitest, Jest, and pytest across monorepos",
      "Strict separation between FLAKY (0 < p < N), DETERMINISTIC_FAIL (0/N), and CLEAN (N/N)",
      "Streams every iteration live via Server-Sent Events to the Morning Officer ledger"
    ],
    codeSnippet: "docker run -i --rm --read-only --cap-drop=ALL --network=none --cpus=1 --memory=1g flakeclinic-worker:1",
    stills: [
      { label: "SWEEP 01", caption: "Randomized iteration matrix across 6 showcase suites", tone: "emerald" },
      { label: "CLASSIFY", caption: "Deterministic 0/10 bugs isolated before AI spend", tone: "coral" },
      { label: "SANDBOX", caption: "Tar-streamed source inside ephemeral tmpfs", tone: "teal-bright" }
    ],
    videoLabel: "Live Docker Stress Sweep Capture (placeholder — swap via src/content/clinic.ts)",
    links: [
      { label: "Run a live scan on FlakeClinic", href: "/app/#connect" },
      { label: "View chaos-scout.mjs on GitHub", href: "https://github.com/Sswastik60/NightShiftHackathon" }
    ]
  },
  {
    slug: "diagnostician",
    index: "02",
    title: "Diagnostician",
    category: "ROOT-CAUSE TRACE",
    year: "v2.0",
    summary:
      "Runs tool-disabled headless Tirion analysis with strict JSON schema validation to isolate shared state, async ordering, and timer drift.",
    overview:
      "External repository code is untrusted data. Diagnostician strips tool access and credentials, passes bounded failure excerpts plus imported source context, and demands a strict JSON diagnosis identifying rootCauseCategory, targetFiles, fixStrategy, isDeterministicAppBug, and safeToAutoFix. Malformed JSON or uncertain diagnoses quarantine cleanly.",
    client: "FlakeClinic v2.0",
    discipline: "Static + Trace AI",
    metric: "Strict JSON Gate",
    status: "STANDBY",
    buildStatus: "Hackathon build",
    hue: "coral",
    highlights: [
      "Zero shell access, zero GitHub credentials inside the inference step",
      "Automatic model fallback on rate limits without stalling overnight shifts",
      "Quarantines deterministic product bugs like invoice-tax (0/10) at $0 patch spend"
    ],
    codeSnippet: '{ "rootCauseCategory": "shared state", "isDeterministicAppBug": false, "safeToAutoFix": true }',
    stills: [
      { label: "SCHEMA", caption: "Required boolean safety gates prevent blind edits", tone: "coral" },
      { label: "CONTEXT", caption: "Bounded import-graph extraction with secret scrubbing", tone: "teal-bright" },
      { label: "FALLBACK", caption: "Rate-limit resilient Tirion provider rotation", tone: "emerald" }
    ],
    videoLabel: "Diagnosis JSON Trace Preview (placeholder)",
    links: [{ label: "Inspect source on GitHub", href: "https://github.com/Sswastik60/NightShiftHackathon" }]
  },
  {
    slug: "surgeon",
    index: "03",
    title: "Surgeon",
    category: "WORKTREE PATCH",
    year: "v2.0",
    summary:
      "Applies minimal single-match root-cause edits on isolated git worktree branches so main stays untouched until a human approves.",
    overview:
      "Every repair happens inside a dedicated git worktree (flakeclinic/cure-*). Proposed edits must match one exact snippet location, pass secret scrubbing, and stay inside reviewed files. Even if a patch succeeds in the worktree, main is never modified without an explicit human click.",
    client: "FlakeClinic v2.0",
    discipline: "Isolated Patching",
    metric: "0 Unapproved Merges",
    status: "STANDBY",
    buildStatus: "Hackathon build",
    hue: "teal-bright",
    highlights: [
      "Exact single-match edit validation rejects ambiguous or oversized hunks",
      "Clean branch-per-suite isolation makes revert and PR creation trivial",
      "Full unified diff captured and scrubbed for Morning Report review"
    ],
    codeSnippet: "- const cache = new FileCache();\n+ const cache = new FileCache(`.cache/session-${id}.json`);",
    stills: [
      { label: "WORKTREE", caption: "Branch splits cleanly off HEAD without dirtying main", tone: "emerald" },
      { label: "MINIMAL", caption: "Targeted line edits only — zero unrelated churn", tone: "teal-bright" },
      { label: "DIFF", caption: "Review-ready unified patches linked to commit SHA", tone: "neutral" }
    ],
    videoLabel: "Git Worktree Surgery Recording (placeholder)",
    links: [
      { label: "Open live Morning Report", href: "/app/#report" },
      { label: "Inspect source on GitHub", href: "https://github.com/Sswastik60/NightShiftHackathon" }
    ]
  },
  {
    slug: "dual-verifier",
    index: "04",
    title: "Dual Verifier",
    category: "PROOF GATE",
    year: "v2.0",
    summary:
      "Blocks .skip, assertion drops, commented asserts, and timer padding via AST analysis before enforcing a full 50/50 determinism rerun.",
    overview:
      "A test that passes because an assertion vanished is worse than a flaky test. Dual Verifier parses JS/TS (@babel/parser) and Python (@lezer/python) ASTs to guarantee every original assertion remains intact, runs local SonarJS static rules, and demands 100% consecutive passes across the proof sweep.",
    client: "FlakeClinic v2.0",
    discipline: "AST & Determinism",
    metric: "50/50 Proof Required",
    status: "STANDBY",
    buildStatus: "Hackathon build",
    hue: "emerald",
    highlights: [
      "Blocks .skip, .only, weakened matchers, and sleep/setTimeout padding",
      "Runs local SonarJS pre-gate before spending compute on 50× verification",
      "Single failure on rerun 1..50 immediately quarantines the candidate patch"
    ],
    codeSnippet: "AST_GUARD: assertionsPreserved=true · skipsAdded=0 · sonarPreGate=PASS · proof=20/20",
    stills: [
      { label: "AST DIFF", caption: "Babel & Lezer structural assertion comparison", tone: "teal-bright" },
      { label: "SONARJS", caption: "Local pre-gate blocks security & reliability smells", tone: "emerald" },
      { label: "PROOF 50X", caption: "Zero tolerance — 49/50 is quarantined honestly", tone: "coral" }
    ],
    videoLabel: "AST Gate & 50x Proof Dial (placeholder)",
    links: [
      { label: "Run a proof shift", href: "/app/#connect" },
      { label: "Inspect source on GitHub", href: "https://github.com/Sswastik60/NightShiftHackathon" }
    ]
  },
  {
    slug: "morning-officer",
    index: "05",
    title: "Morning Officer",
    category: "SHIFT HANDOVER",
    year: "v2.0",
    summary:
      "Packages cured suites, honest quarantines, crash recoveries, SonarQube status, and exact dollar spend into a reviewable Morning Report.",
    overview:
      "When a shift completes overnight, FlakeClinic lands you directly on the Morning Report. Review side-by-side initial vs. proof scores, read the plain-English diagnosis, inspect scrubbed diffs, and trigger one-click Approve & Merge, Create PR, or Discard Patch.",
    client: "FlakeClinic v2.0",
    discipline: "Observability & UX",
    metric: "1-Click Human Gate",
    status: "LOGGED",
    buildStatus: "Hackathon build",
    hue: "coral",
    highlights: [
      "Tracks Primary Metric (Verified Deterministic Cure Rate %) and Guardrails",
      "Exports machine-readable morning-report.json + Markdown summary",
      "Supports optional HTTPS webhook notifications on shift handover"
    ],
    codeSnippet: "cureRate: 1/3 flaky cured · skippedOrWeakenedTests: 0 · spentUsd: $0.0979 / $2.50",
    stills: [
      { label: "BRIEF", caption: "Executive MorningOfficer summary built from shift ledger", tone: "neutral" },
      { label: "DIFF UI", caption: "Color-coded unified diffs with copy & PR actions", tone: "emerald" },
      { label: "LEDGER", caption: "Honest quarantine reasons for every unfixed suite", tone: "coral" }
    ],
    videoLabel: "Morning Report Handover Walkthrough (placeholder)",
    links: [
      { label: "Open live Morning Report", href: "/app/#report" },
      { label: "Inspect source on GitHub", href: "https://github.com/Sswastik60/NightShiftHackathon" }
    ]
  },
  {
    slug: "omega-recovery",
    index: "06",
    title: "Omega Recovery",
    category: "DURABLE WORKFLOW",
    year: "v2.0",
    summary:
      "Durable superstep checkpoints let FlakeClinic survive SIGKILL mid-surgery and resume exactly where it stopped without redoing work.",
    overview:
      "Overnight runs crash. Machines sleep. Networks blip. Built on @future-agi/omega-core, FlakeClinic persists every stage transition cleanly. When restarted after a forced termination, it skips completed Scout and Diagnosis steps and resumes mid-workflow immediately.",
    client: "FlakeClinic v2.0",
    discipline: "Fault Tolerance",
    metric: "SIGKILL Resumable",
    status: "LOGGED",
    buildStatus: "Hackathon build",
    hue: "teal-bright",
    highlights: [
      "Verified with automated pull-plug-demo SIGKILL mid-surgery test",
      "Skips already-persisted Scout and Diagnosis supersteps on restart",
      "Tracks exact crashRecoveryCount honestly in every Morning Report"
    ],
    codeSnippet: "SIGKILL mid-apply_surgery → resumed superstep 1 skipping [input, diagnose_draft] → 20/20 PASS",
    stills: [
      { label: "CHECKPOINT", caption: "Immutable superstep state persisted before surgery", tone: "teal-bright" },
      { label: "RESUME", caption: "Zero wasted AI spend after hard process crash", tone: "emerald" },
      { label: "LEDGER", caption: "Every recovery event audited in morning-report.json", tone: "coral" }
    ],
    videoLabel: "Pull-the-Plug Recovery Demo (placeholder)",
    links: [{ label: "Check repo README", href: "https://github.com/Sswastik60/NightShiftHackathon" }]
  },
  {
    slug: "sonar-gate",
    index: "07",
    title: "SonarQube Gate",
    category: "STATIC QUALITY",
    year: "v2.0",
    summary:
      "Enforces a dual local + SonarCloud Quality Gate keeping bugs, vulnerabilities, and security smells at zero across the engine.",
    overview:
      "Both candidate patches and FlakeClinic itself pass static quality inspection. Pre-gate checks run locally before determinism proofs; SonarCloud tracks main with automated branch quality checks so AI fixes never introduce silent technical debt.",
    client: "FlakeClinic v2.0",
    discipline: "Code Quality",
    metric: "Quality Gate: OK",
    status: "LIVE",
    buildStatus: "Hackathon build",
    hue: "emerald",
    highlights: [
      "Zero bugs, zero vulnerabilities, zero code smells verified on main",
      "Local pre-gate rejects insecure regex, eval, and injection smells",
      "Live npm run sonar-status CLI reports exact open issue counts"
    ],
    codeSnippet: "qualityGateStatus: OK · bugs: 0 · vulnerabilities: 0 · code_smells: 0 · dup: 1.3%",
    stills: [
      { label: "PRE-GATE", caption: "Runs fast locally before 50x verification", tone: "emerald" },
      { label: "CLOUD GATE", caption: "Continuous SonarCloud enforcement on main", tone: "teal-bright" },
      { label: "SECURITY", caption: "SSRF guards, path confinement, and CSRF checks", tone: "neutral" }
    ],
    videoLabel: "SonarQube Gate Verification (placeholder)",
    links: [{ label: "GitHub repository", href: "https://github.com/Sswastik60/NightShiftHackathon" }]
  },
  {
    slug: "docker-sandbox",
    index: "08",
    title: "Docker Sandbox",
    category: "CONTAINER INFRA",
    year: "v2.0",
    summary:
      "Runs untrusted repositories inside ephemeral read-only Linux containers with network disabled, dropped capabilities, and zero host secrets.",
    overview:
      "Static demos are easy; safely executing arbitrary test suites from untrusted repositories takes strict containment. FlakeClinic spawns isolated flakeclinic-worker:1 containers using tar-streamed source, read-only filesystems, --network=none, and strict CPU/memory limits.",
    client: "FlakeClinic v2.0",
    discipline: "Runtime Isolation",
    metric: "network=none",
    status: "LIVE",
    buildStatus: "Hackathon build",
    hue: "coral",
    highlights: [
      "Read-only root filesystem with --cap-drop=ALL and ephemeral tmpfs",
      "Strict 1 CPU / 1 GB memory limits prevent runaway test loops",
      "Tar-streamed source with zero host path bind-mounts or leaked tokens"
    ],
    codeSnippet: "docker run -i --rm --read-only --cap-drop=ALL --network=none --cpus=1 --memory=1g flakeclinic-worker:1",
    stills: [
      { label: "ISOLATED", caption: "Ephemeral worker container with --network=none", tone: "coral" },
      { label: "SECURITY", caption: "No host bind-mounts, dropped Linux capabilities", tone: "teal-bright" },
      { label: "LIVE SSE", caption: "Real-time event stream over local HTTP", tone: "emerald" }
    ],
    videoLabel: "Isolated Docker Sandbox Scan (placeholder)",
    links: [
      { label: "Open live FlakeClinic", href: "/app/#connect" },
      { label: "Inspect source on GitHub", href: "https://github.com/Sswastik60/NightShiftHackathon" }
    ]
  }
];
