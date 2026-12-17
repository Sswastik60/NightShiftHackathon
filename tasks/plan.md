# FlakeClinic — Execution Plan (`tasks/plan.md`)

> Deadline: **Wed, Dec 23, 2026 · 11:59 PM IST** (Personal Submit Target: **9:30 PM IST**)  
> Strategy: **Engine & 6h Run First -> UI Last -> Red-Team & Video**

## Phase 0 · Setup, Tooling & Contract Lock *(Dec 17 Night – Dec 18 Morning)*
- [x] Verify Node.js (`v24.22.3 >= 22.18`), git remote (`Sswastik60/NightShiftHackathon`), and local tooling
- [x] Install **Tirion** (`v0.5.0.983` CLI + Desktop) and **Omega CLI** (`@future-agi/omega` `v1.5.0`)
- [ ] Register team on WeMakeDevs Night Shift, join Discord (`#tirion`, `#omega`), star `future-agi/omega` + `tirioncode/tirion`
- [x] Configure model provider auth in **Tirion** (`google` Gemini) and **Omega** (`groq` + `google` Gemini)
- [ ] Create/connect **SonarQube Cloud** public project for `Sswastik60/NightShiftHackathon` (keep default event Quality Gate unmodified)
- [x] Approve `PRODUCT.md` + `tasks/plan.md` (with `.gitignore`, `.env.example`, and `LICENSE` committed to `main`)

## Phase 1 · Core Engine Spine & Pull-the-Plug Proof *(Dec 18 – Dec 19)*
*(No UI work in this phase — CLI, Omega, Tirion, and SonarQube only)*
- [ ] Initialize `package.json` (Node ESM) with `@future-agi/omega-core`, `@future-agi/omega-sdk`, `@future-agi/omega-memory`
- [ ] Build `showcase-target/` fresh microservice + genuine non-deterministic tests + 1 deterministic app bug + SonarQube smells
- [ ] Build `Chaos Scout`: randomized-order/jitter `N=20` test runner capturing pass ratio (`k/20`) and stderr traces
- [ ] Build `AST/Diff Guard`: blocks `.skip`/`.only`, deleted assertions, blind `sleep()` delays, and out-of-bounds diffs
- [ ] Wire `Omega` durable workflow (`FileWorkflowRunStore`) + `SubagentSupervisor` calling headless `tirion --prompt` with `--output-schema`, `--format result-json`, and `--resume`
- [ ] Wire isolated git worktree manager + timestamped `runs/night-shift.log` + `runs/morning-report.json`
- [ ] **Prove Pull-the-Plug Test:** `SIGKILL` mid-run -> restart -> verify zero repeated finished steps & seamless `--resume`
- [ ] Push initial working skeleton to `main` and confirm **SonarQube Cloud Quality Gate PASS**

## Phase 2 · Full Coupled Loop, Invariant Tests & Dry Run *(Dec 19 – Dec 21)*
- [ ] Connect **SonarQube Cloud API / MCP check** as part of `Dual Verifier` (branch/issue scan + Quality Gate verification)
- [ ] Implement **Draft → Human Approve & Merge / Revert** CLI & state transitions (zero unapproved `main` writes)
- [ ] Implement **Morning Officer** generating `runs/morning-report.md` & structured JSON (fixes, honest quarantines, crash recoveries, Tirion `usage` `$` cost)
- [ ] Write automated `node --test` suite: metric bounds (`<= 100%`), AST guard rejections, SSRF/path guards, `SIGKILL` checkpoint replay test
- [ ] Run end-to-end dry run on `showcase-target/` + verify clean operation on an external repo path
- [ ] **Feature Freeze Core Engine by Dec 21 ~10:00 PM IST**

## Phase 3 · Genuine 6+ Hour Unattended Overnight Run *(Night of Dec 21 → Dec 22)*
- [ ] Start **6–8 hour untouched overnight run** (`Dec 21 ~11:30 PM → Dec 22 ~7:30 AM IST`) generating authentic `runs/` logs
- [ ] Verify morning output, zero hangs, clean SonarQube Quality Gate on `main` *(Backup window available Night of Dec 22 if needed)*

## Phase 4 · Morning Workbench UI (Last), Audit, Video & Submit *(Dec 22 – Dec 23)*
- [ ] Design & build Morning Clinic Workbench UI *only after engine + 6h run pass*:
  - Generate `design-system/MASTER.md` via `ui-ux-pro-max-cli` (Editorial/Industrial Lab aesthetic, zero purple AI gradients)
  - Persuade view + Operate Workbench (live `runs/` + Omega checkpoint timeline, `14/20 → 50/50` visual proof, Dual-Layer SonarQube panel, **1-Click Approve & Merge / Revert**, Morning Report view)
- [ ] Run Chromium multi-viewport verification (`1440px`, `1024px`, `768px`, `390px`), keyboard/WCAG contrast audit
- [ ] Run fresh-clone Pull-the-Plug test as if we are a judge
- [ ] Record ≤3-min captioned Demo Video (Tirion building + Fresh run + Pull-the-Plug + 50/50 + SonarQube + Human Approve + 6h log)
- [ ] Polish judge-proof `README.md` (live/clone setup, Mermaid diagram, 3 screenshots, SonarQube link, AI disclosure)
- [ ] Publish X + LinkedIn posts tagging `@SonarSource`/`Sonar`, `@FutureAGI_`/`Future AGI`, `@WeMakeDevs`/`WeMakeDevs`
- [ ] Submit repo, SonarQube link, 6h run log, video, social links, and sponsor feedback form **by Wed, Dec 23, 9:30 PM IST**
