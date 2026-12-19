# FlakeClinic

> **Autonomous Overnight Flaky-Test Triage, Worktree Cure, and Human-Gated Verification Engine**  
> Built for the **WeMakeDevs Night Shift Hackathon** using **Tirion**, **Future AGI Omega**, and **SonarQube Cloud**.

FlakeClinic runs unattended overnight inside your repository: it detects intermittent flaky tests (without touching deterministic product bugs), diagnoses their timing/ordering/state root causes through **Tirion** inside isolated git worktrees, gates every candidate fix with an **AST/diff guard**, **SonarQube static rules**, and **multi-iteration determinism proofs** (`N=50` by default), survives hard `SIGKILL` crashes mid-surgery via **Omega durable checkpoints**, and holds every fix safely in `READY_FOR_APPROVAL` until you explicitly run `approve` or `revert` in the morning.

## Live Web Clinic & Illustrated Street

Run `npm install`, `npm run build` (or `npm run dev` for hot reload), and `npm start` (or `npm run worker:build` once for Docker-isolated GitHub repo scanning), then open `http://127.0.0.1:5173`.

- **Explore (`#street`)**: A day, golden-hour, and midnight *ligne claire* San Francisco street with time-of-day & opt-in local weather (Open-Meteo) controls. Hover or tap neighbors to inspect test clues.
- **Connect (`#connect`)**: Connect your GitHub account (via one-click GitHub App setup for private repos & PR publishing) or enter any public GitHub repository URL, automatically detect Node/Vitest/Jest/pytest test suites, schedule an immediate or overnight shift, or launch the built-in 6-suite Sample API shift.
- **Live Clinic (`#clinic`)**: A Pixel-Agents-inspired 5-agent clinic interior driven by live SSE events where **Chaos Scout**, **Diagnostician**, **Surgeon**, **Dual Verifier**, and **Morning Officer** walk between workstations, hand off cases across the central counter, and stream real-time logs on click.
- **Morning Report (`#report`)**: Automatically opens when a finished shift awaits your return. Inspect root-cause diagnoses, failure traces, and unified diffs, then **Create PR / Approve & Merge** or **Discard** fixes in one click. Also supports importing local `runs/morning-report.json` files or running offline via `npm run build:offline` (`build/FlakeClinic.html`).

---

## Architecture

```mermaid
flowchart TD
  CLI["FlakeClinic CLI (src/cli.mjs)"] --> Scout["Chaos Scout (N=20 Randomized Stress Runs)"]
  Scout -->|"0/N Deterministic"| Quarantine["Quarantine Ledger (Honest Human Escalation)"]
  Scout -->|"Intermittent k/N"| OmegaWF["Omega Durable Workflow (AgentWorkflowRunner + FileWorkflowRunStore)"]
  OmegaWF -->|"Checkpoint Superstep 1"| Diag["Tirion Diagnostician (ask / fail-on-ask)"]
  Diag -->|"safeToAutoFix=false / Budget Cap"| Quarantine
  Diag -->|"safeToAutoFix=true"| WT["Isolated Git Worktree Branch (main stays clean)"]
  WT --> Surg["Omega SubagentSupervisor -> Headless Tirion Surgeon (build / jsonl)"]
  Surg -->|"Checkpoint Superstep 2"| Verify["Dual Verifier"]
  Verify --> AST["AST & Diff Guard (Blocks .skip, .only, sleep(), Assertion Drops)"]
  Verify --> SonarPre["Local SonarJS Pre-Gate + SonarCloud API"]
  Verify --> Proof["N=50 Determinism Stress Gate"]
  AST & SonarPre & Proof -->|"Any Check Fails"| RevertWT["Auto-Revert Worktree & Quarantine"]
  AST & SonarPre & Proof -->|"50/50 PASS & Clean"| Stage["Commit Candidate to Worktree Branch (READY_FOR_APPROVAL)"]
  Stage --> Morning["Omega MorningOfficer + Morning Report (runs/morning-report.md & .json)"]
  Morning -->|"Human Choice"| Merge["npm run approve / npm run revert"]
```

---

## Core Metrics & Safety Guardrails

- **Primary Metric — Verified Deterministic Cure Rate (`[0, 100]%`):** Percentage of detected flaky suites (`0 < pass < N`) whose root-cause patches pass `50/50` consecutive stress runs, the AST/Diff guard, and SonarQube static checks.
- **Guardrail Metrics:**
  - `0` skipped/disabled/weakened assertions (`.skip`, `.only`, `todo`, `process.exit(0)`, test `setTimeout` padding, or net assertion removals are automatically rejected and reverted).
  - `0` silent writes to `main` (all fixes stay isolated on `flakeclinic/cure-*` branches until explicit `npm run approve -- <id>`).
  - **Honest Quarantine:** Deterministic `0/N` product bugs (e.g., `showcase-target/test/invoice-tax.test.mjs`) are escalated immediately at Scout with `$0` LLM spend rather than guessed over.
  - **Hard Spend Cap:** Enforces `FLAKECLINIC_MAX_SHIFT_USD` (default `$2.50`) before invoking LLM steps.
  - **SSRF & Secret Protection:** Validates target/webhook URLs against loopback/private IP ranges and keeps credentials out of git and sandboxed Tirion child environments.

---

## Live Verification Snapshot

- **SonarQube Cloud Project:** [`Sswastik60_NightShiftHackathon`](https://sonarcloud.io/project/overview?id=Sswastik60_NightShiftHackathon)
- **Automated Test Suite (`node --test`):** Run `npm run test:coverage` to inspect pass counts and per-file LCOV line/function coverage (`coverage/lcov.info`).
- **Real Crash-Recovery Proof (`pull-plug-demo`):** Verified live `SIGKILL` mid-`apply_surgery`, automatic recovery via Omega `AgentWorkflowRunner.resume` skipping completed `[input, diagnose_draft]` steps, reusing the worktree, curing `test/event-buffer.test.mjs` (`4/20` -> `20/20 deterministic`), and staging cleanly for `approve`/`revert`.

---

## Prerequisites & Setup

- **Node.js:** `>= 22.18.0` (verified on `v24.22.3`)
- **Git:** `>= 2.30`
- **Tirion CLI:** `v0.5.0.983+` (`tirion` on `PATH` or default install path) configured with your Google Gemini provider profile (`gemini-3.1-flash-lite`, fallback `gemini-3.5-flash-lite`)
- **Future AGI Omega:** `@future-agi/omega-core`, `@future-agi/omega-sdk`, `@future-agi/omega-memory` (installed via `npm install`)
- **SonarQube Cloud Token:** Optional read token stored in `.env` (see [.env.example](.env.example))

```bash
git clone https://github.com/Sswastik60/NightShiftHackathon.git
cd NightShiftHackathon
npm install
cp .env.example .env
# Edit .env to set SONAR_TOKEN / provider keys if running live scans & MorningOfficer LLM briefs
```

---

## Judge Quickstart & Commands

### 1. Run Automated Unit, Guardrail & Crash-Recovery Tests + LCOV Coverage
```bash
npm test
npm run test:coverage
```

### 2. Run the Live "Pull-the-Plug" `SIGKILL` Demo
Launches a live headless shift on `showcase-target` (`event-buffer`), injects a mid-surgery stall, kills the child process with `SIGKILL` once Omega checkpoints to disk, automatically runs `resume`, skips already-completed steps, verifies `20/20` determinism, and renders the Morning Report:
```bash
npm run pull-plug-demo -- --filter event-buffer --runs 10 --proof 20
```

### 3. Run FlakeClinic & Inspect / Approve / Revert Staged Cures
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
- `test/batch-order.test.mjs` — Unsorted/async arrival order nondeterminism (`FLAKY` -> curable)
- `test/cache-store.test.mjs` — Shared mutable cache / TTL race (`FLAKY` -> curable)
- `test/event-buffer.test.mjs` — Fire-and-forget async flush timing race (`FLAKY` -> curable)
- `test/port-probe.test.mjs` — Ephemeral port binding race (`FLAKY` -> curable)
- `test/token-bucket.test.mjs` — Clock-tick refill race (`FLAKY` -> curable)
- `test/invoice-tax.test.mjs` — True deterministic calculation mismatch (`DETERMINISTIC_FAIL` -> quarantined honestly with `$0` LLM spend)

---

## Honest Limitations

- **SonarQube Cloud Free Plan Branch Behavior:** SonarCloud Free analyzes the default `main` branch after pushes rather than ephemeral feature branches. FlakeClinic addresses this cleanly with `runLocalSonarPreGate` inside candidate worktrees before commit and `fetchSonarCloudSnapshot` against `main` after merges.
- **Provider Free-Tier Rate Limits:** Back-to-back multi-turn agent loops can trigger free-tier per-minute token caps (`250K TPM` on `gemini-3.1-flash-lite`). `TirionSupervisorAdapter` detects rate-limit refusals (`429` / `Quota exceeded`) and automatically falls back to configured secondary models (`gemini-3.5-flash-lite`).
- **Report scope** — The street can represent up to 14 distinct suites. The report lists every clean, quarantined, staged and merged suite in the file. The local SonarJS check applies to a candidate patch. The SonarQube Cloud status describes the main branch at report time.

---

## AI Tools Disclosure

- **Tirion (`v0.5.0.983`):** Core autonomous diagnosis & patch runtime executed by FlakeClinic workers via Omega `CommandSubagentRunner` + `SubagentSupervisor`.
- **Future AGI Omega (`@future-agi/omega-core`, `omega-sdk`, `omega-memory`):** Durable checkpoint workflow engine (`AgentWorkflowRunner`, `FileWorkflowRunStore`), sandboxed subagent supervisor, and `MorningOfficer` handover agent.
- **Antigravity:** Coding assistant used alongside the developer to scaffold architecture, unit tests, and verification scripts.
- **OpenAI Codex** helped implement and test the illustrated street and report reader. OpenAI’s built-in image generator produced the [street illustrations](web/ARTWORK.md).
