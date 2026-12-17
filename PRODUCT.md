# FlakeClinic — Product Contract (Stage 0)

> **One-sentence handle:** FlakeClinic is an overnight repair clinic on **Omega + Tirion + SonarQube** that stress-hunts flaky tests until they fail, lets Tirion cure the root race condition in an isolated worktree, proves **50/50 determinism + a green SonarQube Quality Gate**, and wakes engineers up to an interactive **Morning Report** where they approve or revert fixes in one click.

## 1. Core Problem & Judge Alignment
- **Pain:** Non-deterministic ("flaky") tests break CI trust and force engineers to mash "Re-run." Teams don't trust blind overnight AI bots to fix them because bots either slap `sleep()` hacks, delete assertions, or push broken code to `main`.
- **Target Judges:** Senior engineers, SREs, CTOs, plus **Sonar**, **Future AGI**, and **WeMakeDevs** (100-pt rubric: `25` Tirion+SonarQube, `25` Omega, `20` Coupled Tie-Breaker, `20` Real-Team Trust, `10` Demo Video + **Best Morning Report** bonus).

## 2. Sponsor-Core Invariant (Non-Negotiable)
Remove any one sponsor tool and the core system cannot function:
1. **Omega (`@future-agi/omega-core`, `omega-sdk`, `omega-memory`)** drives the durable 5-agent workflow, step checkpoints on disk (`FileWorkflowRunStore` / `SqliteDurableRunStore`), nightly scheduling, and CLI worker supervision (`SubagentSupervisor`).
2. **Tirion (`tirion --prompt`)** builds the repository *and* runs headlessly inside Omega as the **Diagnostician & Surgeon** (`--output-schema`, `--format result-json` / `jsonl`, `--resume <session_id>`, `--prompt-permission-mode fail-on-ask`).
3. **SonarQube Cloud** gates both the main FlakeClinic repository and every candidate cure branch before a fix can leave quarantine.

## 3. Metrics & Safety Boundaries
- **Primary Goal Metric:** **Verified Deterministic Cure Rate (%)** — flaky tests transitioning from intermittent failure (`< 20/20` under stress) to **`50/50` consecutive passes** AND passing the **SonarQube Quality Gate** (`<= 100%` bounded invariant).
- **Guardrail Metrics (Anti-Slop / Anti-Cheat):**
  1. **Assertion Integrity (`0` Cheated Passes):** AST/diff guard rejects `.skip`, `.only`, deleted/weakened `assert`/`expect` calls, and blind `setTimeout`/`sleep` workarounds.
  2. **Human-in-the-Loop Gate (`0` Silent Main Merges):** Every fix stays in `DRAFT` (isolated git worktree + candidate branch/PR) until explicit human click: **Approve & Merge** or **Revert / Quarantine**.
  3. **Honest Quarantine + Cost Ceiling:** Real deterministic product bugs and fixes exceeding the per-shift token `$` budget (parsed from Tirion's `usage` JSON) are cleanly aborted, logged, and flagged under **Needs Human**.

## 4. Multi-Agent Architecture (Engine First, UI Last)
```
[1. Chaos Scout] ──(N=20 jitter stress)──▶ Flaky Candidates + Traces (Checkpointed)
       │
       ▼
[2. Diagnostician] ──(tirion --mode ask --output-schema)──▶ Root-Cause Diagnosis + DRAFT Cure Plan
       │
       ▼
[3. Surgeon] ──(git worktree + tirion --prompt + session_id saved)──▶ Minimal Patch
       │
       ▼
[4. Dual Verifier] ──▶ AST Guard ─▶ 50× Stress Run ─▶ SonarQube Check
       │                                                   │
       ├── PASS ──▶ [5. Morning Officer] ──▶ READY FOR APPROVAL (1-Click Merge/Revert)
       └── FAIL ──▶ Retry once via tirion --resume OR Rollback + QUARANTINED (Honest Note)
```

## 5. Dual-Target Strategy (Real Unattended Fuel + Instant Demo)
- **Works on any local or public Git repo** (judge-reproducible pull-the-plug test via `--target <path>`).
- **Built-in `showcase-target/` (freshly authored during hackathon):** A realistic multi-module Node.js API with genuine non-deterministic tests (timer race, shared mutable state, port collision, event-loop race, async cleanup leak), real SonarQube issues, and **1 genuine deterministic app bug** to prove FlakeClinic refuses to lie and quarantines real product bugs.

## 6. Build Order Rule
**Backend & CLI engine first; UI last.** We will NOT build the web UI until the Omega + Tirion + SonarQube engine passes `SIGKILL` Pull-the-Plug recovery, automated invariant tests, and a clean end-to-end shift run.

## 7. Non-Goals & Anti-Goals
- Never auto-push or auto-merge to `main` without human approval.
- Never install `@omega/*` npm packages (strictly `@future-agi/omega-*`).
- Never fabricate run logs, weaken the SonarQube Quality Gate, or commit secrets.
- Never skip disclosing AI tools used in `README.md`.
