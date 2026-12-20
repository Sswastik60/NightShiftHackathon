# FlakeClinic

> **Autonomous Overnight Flaky-Test Triage, Worktree Cure, and Human-Gated Verification Engine**  
> Built for the **WeMakeDevs Night Shift Hackathon** using **Tirion**, **Future AGI Omega**, **SonarQube Cloud**, and **Docker on Zerops**.

[![Live App on Zerops](https://img.shields.io/badge/Live%20Flow-Start%20at%20Landing%20Page-4fd18b?style=for-the-badge)](https://app-1ab4-5173.prg1.zerops.app)
[![Open FlakeClinic](https://img.shields.io/badge/Try%20It-Scan%20a%20Repo-%23ff6f59?style=for-the-badge)](https://app-1ab4-5173.prg1.zerops.app/app/#connect)
[![Morning Report](https://img.shields.io/badge/View-Morning%20Report-2fb5a5?style=for-the-badge)](https://app-1ab4-5173.prg1.zerops.app/app/#report)
[![SonarQube Cloud](https://img.shields.io/badge/SonarCloud-Quality%20Gate%20OK-0f4a42?style=for-the-badge)](https://sonarcloud.io/project/overview?id=Sswastik60_NightShiftHackathon)

FlakeClinic runs unattended overnight inside your repository: it detects intermittent flaky tests (without touching deterministic product bugs), diagnoses their timing/ordering/state root causes through **Tirion** inside isolated git worktrees, gates every candidate fix with an **AST/diff guard**, **SonarQube static rules**, and **multi-iteration determinism proofs** (`N=50` default CLI, `N=20` live Zerops demo), survives hard `SIGKILL` crashes mid-surgery via **Omega durable checkpoints**, and holds every fix safely in `READY_FOR_APPROVAL` until a human approves or reverts in the morning.

---

## Try It Live (Single Unified Flow, Zero Setup)

| Step | URL | What You Can Do |
| --- | --- | --- |
| **1. Landing Page & 8-Module Showcase** | https://app-1ab4-5173.prg1.zerops.app/ | Start on the **Dusk Wave** WebGL landing page, explore all 8 architecture modules, and click **Open FlakeClinic →** for a smooth same-origin transition into the live app. |
| **2. Live FlakeClinic App** | https://app-1ab4-5173.prg1.zerops.app/app/ | Explore the 5 autonomous agents (`#agents`), trigger shifts, and click **← Home** anytime to glide straight back to `/`. |
| **3. Connect & Scan Any Repo** | https://app-1ab4-5173.prg1.zerops.app/app/#connect | Paste any public GitHub repository URL or run the built-in 6-suite Sample API shift inside `--network=none` Docker workers. |
| **4. Morning Report Handover** | https://app-1ab4-5173.prg1.zerops.app/app/#report | Inspect the recorded shift handover: `1/3` flaky cured (`1/10 → 20/20`), honest quarantines, diffs, SonarQube status, and exact dollar spend (`$0.0979`). |
| **SonarQube Cloud Dashboard** | https://sonarcloud.io/project/overview?id=Sswastik60_NightShiftHackathon | Verify the live Quality Gate (`OK` — `0` bugs, `0` vulnerabilities). |

*(Legacy links like `/#connect` and `/#report` redirect automatically to `/app/#connect` and `/app/#report`.)*

---

## Visual Walkthrough for Judges

### 1. Unified Landing Page → Live App on Zerops (`https://app-1ab4-5173.prg1.zerops.app`)

One server (`src/web/server.mjs`) serves the **Dusk Wave** landing page & 8-module showcase at **`/`** (built from `showcase/`) and mounts the live **FlakeClinic** app at **`/app/`** (built from `web/`), running on **Zerops** (`alpine/docker@26.1`) using Docker-outside-of-Docker to execute untrusted test suites inside ephemeral `flakeclinic-worker:1` containers (`--read-only --cap-drop=ALL --network=none --cpus=1 --memory=1g`).

| Agents Stage (`/app/#agents`) | Connect a Repository (`/app/#connect`) |
| :---: | :---: |
| ![Live Zerops Agents Stage](docs/screenshots/zerops-landing.jpg) | ![Live Zerops Connect Repository](docs/screenshots/zerops-connect.jpg) |

**Morning Report (`/app/#report`)** — verified deterministic cure rate, SonarQube status, crash recovery count, exact spend, and per-suite diff review:

![Live Zerops Morning Report](docs/screenshots/zerops-report.jpg)

---

### 2. Dusk Wave Interactive 3D Showcase (`showcase/`)

A standalone **React + React Three Fiber + GSAP + Lenis** showcase (`showcase/`) explaining all 8 core modules with optical wave-glass shaders, dynamic per-module scene lighting, mouse-wheel nested scrolling inside module deep-dives, and direct links straight into the live Zerops deployment (`Open FlakeClinic ↗`, `Run a Scan ↗`, `Morning Report ↗`).

| Hero Stage (`1440×900`) | Mobile (`390×844`) |
| :---: | :---: |
| ![Dusk Wave Showcase Hero](docs/screenshots/showcase-hero.jpg) | <img src="docs/screenshots/showcase-mobile.jpg" alt="Dusk Wave Showcase Mobile" width="260" /> |

| Module Stack — Emerald (`Chaos Scout`) | Module Stack — Coral Hue Shift (`Diagnostician`) |
| :---: | :---: |
| ![Module Stack Emerald](docs/screenshots/showcase-stack-emerald.jpg) | ![Module Stack Coral](docs/screenshots/showcase-stack-coral.jpg) |

| Module Deep-Dive (Hidden Scrollbars, Native Wheel Scroll) | Footer & Live Zerops Links |
| :---: | :---: |
| ![Module Detail Overlay](docs/screenshots/showcase-module-detail.jpg) | ![Showcase Footer Reflection](docs/screenshots/showcase-footer.jpg) |

---

## How Everything Connects

| Component | Path | Connected To | Role |
| --- | --- | --- | --- |
| **Live Web App (Zerops)** | `src/web/server.mjs` + `web/` + `zerops.yaml` | `worker/` & `src/` | Public judge clinic at `https://app-1ab4-5173.prg1.zerops.app` (real SSE streams, GitHub repo scanning, Morning Report UI). |
| **Isolated Worker Sandbox** | `worker/` (`flakeclinic-worker:1`) | Spawned by `src/` | Executes untrusted JS/TS/Python test suites read-only with `--network=none`, `--cap-drop=ALL`, 1 CPU, 1 GB RAM. |
| **Core Engine & CLI** | `src/cli.mjs` + `src/` | Omega + Tirion + SonarQube | Chaos Scout, tool-disabled Diagnostician, git-worktree Surgeon, Dual Verifier (AST + SonarJS + determinism proof), Morning Officer. |
| **3D Showcase (`Dusk Wave`)** | `showcase/` | Links to live Zerops app & GitHub | Interactive 8-module WebGL tour with direct buttons to `app-1ab4-5173.prg1.zerops.app` (`#connect`, `#report`). |
| **Showcase Target Suites** | `showcase-target/` | Scanned by CLI & Web App | 6 realistic flake archetypes (5 curable timing/state flakes + 1 deterministic app bug quarantined honestly). |

---

## Architecture

```mermaid
flowchart TD
  Showcase["Dusk Wave 3D Showcase (showcase/)"] -->|"Open FlakeClinic / #connect / #report"| WebApp["Live Zerops Web App (src/web/server.mjs + web/)"]
  WebApp --> CLI["FlakeClinic Engine (src/cli.mjs)"]
  CLI --> Scout["Chaos Scout (N=10..20 Randomized Stress Runs in Docker)"]
  Scout -->|"0/N Deterministic"| Quarantine["Quarantine Ledger (Honest Human Escalation, $0 LLM Spend)"]
  Scout -->|"Intermittent k/N"| OmegaWF["Omega Durable Workflow (AgentWorkflowRunner + FileWorkflowRunStore)"]
  OmegaWF -->|"Checkpoint Superstep 1"| Diag["Tirion Diagnostician (Tool-Disabled, Strict JSON Schema)"]
  Diag -->|"safeToAutoFix=false / Budget Cap"| Quarantine
  Diag -->|"safeToAutoFix=true"| WT["Isolated Git Worktree Branch (main stays clean)"]
  WT --> Surg["Omega SubagentSupervisor -> Headless Tirion Surgeon"]
  Surg -->|"Checkpoint Superstep 2"| Verify["Dual Verifier"]
  Verify --> AST["AST & Diff Guard (Blocks .skip, .only, sleep(), Assertion Drops)"]
  Verify --> SonarPre["Local SonarJS Pre-Gate + SonarCloud API"]
  Verify --> Proof["Determinism Stress Gate (20/20 Live · 50/50 CLI)"]
  AST & SonarPre & Proof -->|"Any Check Fails"| RevertWT["Auto-Revert Worktree & Quarantine"]
  AST & SonarPre & Proof -->|"PASS & Clean"| Stage["Commit Candidate to Worktree Branch (READY_FOR_APPROVAL)"]
  Stage --> Morning["Omega MorningOfficer + Morning Report (runs/morning-report.md & .json)"]
  Morning -->|"Human Choice"| Merge["Approve & Merge / Create PR / Revert"]
```

---

## Core Metrics & Safety Guardrails

- **Primary Metric — Verified Deterministic Cure Rate (`[0, 100]%`):** Percentage of detected flaky suites (`0 < pass < N`) whose root-cause patches pass consecutive stress reruns (`50/50` CLI, `20/20` live Zerops config), the AST/Diff guard, and SonarQube static checks.
- **Guardrail Metrics:**
  - `0` skipped, disabled, or weakened assertions (`.skip`, `.only`, `todo`, `process.exit(0)`, test `setTimeout` padding, or net assertion removals are automatically rejected and reverted).
  - `0` silent writes to `main` (all fixes stay isolated on `flakeclinic/cure-*` branches until explicit `npm run approve -- <id>`).
  - **Honest Quarantine:** Deterministic `0/N` product bugs (e.g., `showcase-target/test/invoice-tax.test.mjs`) are escalated immediately at Scout with `$0` LLM spend rather than guessed over.
  - **Hard Spend & Public Rate Caps (Visible Live in `/app/#connect`):**
  - Per-shift cap: `FLAKECLINIC_MAX_SHIFT_USD` (`$0.15` on public Zerops, `$2.50` default CLI).
  - Global daily UTC budget: `FLAKECLINIC_DAILY_USD_CAP` (`$1.00/day` on public Zerops; active shifts reserve their cap upfront to prevent concurrent overshoot).
  - Rate limits: `FLAKECLINIC_MAX_AI_SHIFTS_PER_HOUR` (`2/hr` per visitor) and `FLAKECLINIC_GLOBAL_AI_SHIFTS_PER_HOUR` (`6/hr` globally).
  - Suite cap: `FLAKECLINIC_MAX_AI_FILES` (`8` suites per public AI auto-fix shift; Detection Only stays open).
- **Real-World Validation:** See [`docs/REAL_WORLD_RESULTS.md`](docs/REAL_WORLD_RESULTS.md) for full before/after screenshots, diffs, and honest quarantines across 3 public repos (`BlaZe08-Dev/flakeprint-demo-node`, `BlaZe08-Dev/flakeprint-demo-python`, and `shayki-organization/flaky-demo-jest` — 17 suites tested for **`$0.0319`** total spend).
  - **SSRF, CSRF & Secret Protection:** Validates target/webhook URLs against loopback/private IP ranges, protects sessions with HttpOnly cookies, and keeps credentials out of git and sandboxed worker/inference environments.

---

## Live Verification Snapshot

- **Live Zerops Deployment:** https://app-1ab4-5173.prg1.zerops.app (HTTP `200 OK`, `CLINIC_PUBLIC_MODE=1`, Docker worker image built in `prepareCommands`).
- **SonarQube Cloud Project:** [`Sswastik60_NightShiftHackathon`](https://sonarcloud.io/project/overview?id=Sswastik60_NightShiftHackathon) — Quality Gate `OK`, `0` bugs, `0` vulnerabilities.
- **Automated Test Suite (`node --test`):** Run `npm test` or `npm run test:coverage` to verify unit, guardrail, web-server, and crash-recovery tests with LCOV coverage (`coverage/lcov.info`).
- **Real Crash-Recovery Proof (`pull-plug-demo`):** Verified live `SIGKILL` mid-`apply_surgery`, automatic recovery via Omega `AgentWorkflowRunner.resume` skipping completed `[input, diagnose_draft]` steps, reusing the worktree, curing `test/event-buffer.test.mjs` (`4/20` → `20/20 deterministic`), and staging cleanly for `approve`/`revert`.

---

## Judge Quickstart

### 1. Run the Core FlakeClinic Web App Locally
```bash
git clone https://github.com/Sswastik60/NightShiftHackathon.git
cd NightShiftHackathon
npm install
cp .env.example .env      # optional: add SONAR_TOKEN / provider keys
npm run worker:build      # build flakeclinic-worker:1 sandbox image (requires Docker)
npm run build
npm start                 # http://127.0.0.1:5173
```

### 2. Run the Dusk Wave 3D Showcase (`showcase/`)
```bash
cd showcase
npm install
npm run dev               # http://127.0.0.1:5180  (append ?debug for live shader/lighting GUI)
npm run build             # Type-check + production bundle in showcase/dist/
```

### 3. Run Tests, Coverage & Crash-Recovery Demo
```bash
# Unit, guardrail, web-server & recovery tests
npm test
npm run test:coverage

# Live "Pull-the-Plug" SIGKILL mid-surgery recovery demo
npm run pull-plug-demo -- --filter event-buffer --runs 10 --proof 20
```

### 4. CLI Shift, Resume, Report, Approve / Revert & Sonar Status
```bash
# Single sweep over showcase-target (or pass --target <path-to-repo> --hours 6.2)
npm run shift -- --fresh --runs 20 --proof 50

# Resume an interrupted shift from Omega + shift checkpoints
npm run resume

# Inspect Morning Report (runs/morning-report.md & runs/morning-report.json)
npm run report

# Human decision: merge staged cure branch into main OR revert cleanly
npm run approve -- <candidate-id>
npm run revert -- <candidate-id>

# Query live SonarQube Cloud Quality Gate & open issues on main
npm run sonar-status
```

---

## Showcase Target Suites (`showcase-target/`)

`showcase-target/` provides 6 self-contained test suites representing real production flake archetypes:
- `test/batch-order.test.mjs` — Unsorted/async arrival order nondeterminism (`FLAKY` → curable)
- `test/cache-store.test.mjs` — Shared mutable cache / TTL race (`FLAKY` → curable)
- `test/event-buffer.test.mjs` — Fire-and-forget async flush timing race (`FLAKY` → curable)
- `test/port-probe.test.mjs` — Ephemeral port binding race (`FLAKY` → curable)
- `test/token-bucket.test.mjs` — Clock-tick refill race (`FLAKY` → curable)
- `test/invoice-tax.test.mjs` — True deterministic calculation mismatch (`DETERMINISTIC_FAIL` → quarantined honestly with `$0` LLM spend)

---

## Honest Limitations

- **SonarQube Cloud Free Plan Branch Behavior:** SonarCloud Free analyzes the default `main` branch after pushes rather than ephemeral feature branches. FlakeClinic addresses this cleanly with `runLocalSonarPreGate` inside candidate worktrees before commit and `fetchSonarCloudSnapshot` against `main` after merges.
- **Provider Free-Tier Rate Limits:** Back-to-back multi-turn agent loops can trigger free-tier per-minute token caps (`250K TPM` on `gemini-3.1-flash-lite`). `TirionSupervisorAdapter` detects rate-limit refusals (`429` / `Quota exceeded`) and automatically falls back to configured secondary models (`gemini-3.5-flash-lite`).
- **Report Scope:** The local SonarJS check applies to each candidate patch; the SonarQube Cloud status describes `main` at report time.
- **Hosted Live Demo Proofs:** The live Zerops instance defaults to `FLAKECLINIC_HUNT_RUNS=12` and `FLAKECLINIC_PROOF_RUNS=20` for responsive judge runs; the CLI defaults to `--proof 50`.

---

## AI Tools Disclosure

- **Tirion (`v0.5.0.983`):** Core autonomous diagnosis & patch runtime executed by FlakeClinic workers via Omega `CommandSubagentRunner` + `SubagentSupervisor`.
- **Future AGI Omega (`@future-agi/omega-core`, `omega-sdk`, `omega-memory`):** Durable checkpoint workflow engine (`AgentWorkflowRunner`, `FileWorkflowRunStore`), sandboxed subagent supervisor, and `MorningOfficer` handover agent.
- **Antigravity:** Coding assistant used alongside the developer to build the Dusk Wave 3D showcase, architecture, unit tests, visual polish, and verification scripts.
- **OpenAI Codex:** Helped implement and test the earlier street/report reader and web workflows.
