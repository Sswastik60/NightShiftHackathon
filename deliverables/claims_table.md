# FlakeClinic v2.0 — Factual Claims Table

Every stat, label, run count, and benchmark number in `script.json`, captions, and on-screen graphics maps to its verified source below.

| Claim / Stat (VO or On-Screen) | Exact Value / Wording | Dataset Type | Verified Source |
| --- | --- | --- | --- |
| Google flaky test rate | "Back in 2016, Google reported that almost 16% of its tests show some flakiness" | Industry report | [Google Testing Blog — *Flaky Tests at Google and How We Mitigate Them*](https://testing.googleblog.com/2016/05/flaky-tests-at-google-and-how-we.html) (John Micco, May 2016) |
| Atlassian Jira flaky failure share | "~15% of Jira backend failures" | Industry report | Atlassian Engineering Blog — *Taming Test Flakiness* (Dec 8, 2025) |
| Atlassian developer hours cost | "150,000+ developer hours a year" | Industry report | Atlassian Engineering Blog — *Taming Test Flakiness* (Dec 8, 2025) |
| Exact tagline | "Flaky tests cured while you sleep." | Product UI | Live hero `<h1>` in `showcase/src/components/HeroOverlay.tsx` |
| Hackathon sponsor labels | Omega (`Durable Runtime · Sponsor`), Tirion (`Headless Inference · Sponsor`), SonarQube (`Quality Gate`) | Hackathon stack | `README.md` line 4 & `package.json` (`@future-agi/omega-core`, `tirion`, SonarCloud) |
| 8 module names & roles | `01` Chaos Scout, `02` Diagnostician, `03` Surgeon, `04` Dual Verifier, `05` Morning Officer, `06` Omega Recovery, `07` SonarQube Gate, `08` Docker Sandbox | Product UI | `showcase/src/content/clinic.ts` & recaptured local `/works/<slug>` pages |
| Module page metadata (updated) | `System: FlakeClinic v2.0`, `Version: v2.0`, `Status: Hackathon build` (replaced `"Verified in production"`, `"Client"`, `"Year"`) | Product UI | `showcase/src/content/clinic.ts` & `showcase/src/components/ProjectDetail.tsx` (rebuilt & recaptured locally from `showcase/dist`; not yet redeployed to Zerops) |
| Dual Verifier run count | "Up to 50 runs, depending on the gate" (`20` live web / `50` CLI default) | Product config | `zerops.yaml` (`FLAKECLINIC_PROOF_RUNS=20`) & `src/config/env.mjs` (default `50`) |
| AST & static rule details (on-screen only) | `@babel/parser`, `@lezer/python`, local SonarJS pre-gate | Codebase | `src/guards/assertions.mjs`, `src/integrations/sonarqube-client.mjs` |
| Docker isolation flags | `--read-only --cap-drop=ALL --network=none --cpus=1 --memory=1g` | Codebase | `src/web/worker.mjs` |
| Seeded demo repos total | `3 seeded demo repos · 17 suites · $0.0319 total LLM spend` (`$0.031949` exact) | **Seeded demo repos** (public GitHub repos from `docs/REAL_WORLD_RESULTS.md`, NOT production OSS) | `docs/case-studies/*/result.json`: `flakeprint-demo-node` (8 suites, `$0.012428`) + `flakeprint-demo-python` (7 suites, `$0.015380`) + `flaky-demo-jest` (2 suites, `$0.004141`) |
| `flakeprint-demo-node` cure | `test/payments.test.ts`: `10/12 → 20/20` (`setTimeout(r, 50)` → `await done;`). Before grid displays exactly 10 green `PASS` + 2 red `FAIL`; after animates to 20 green `PASS`. | **Seeded demo repo** (`BlaZe08-Dev`) | `docs/case-studies/flakeprint-demo-node/result.json` |
| Live deployment cure | `BlaZe08-Dev/flakeprint-demo-python`, `tests/test_notifier.py`: `9/12 → 20/20` (`time.sleep(0.08)` → `notifier.flush()`, `$0.0033`) | **Seeded demo repo** (`BlaZe08-Dev`), run live on Zerops | Live shift `e6b2cd28-8b73-4cfc-a120-dff59cd51f6e` |
| Morning Report clip in Proof scene | 4.70s real `/app/#report` UI playback (`13-app-report.mp4`), explicitly labeled `RECORDED /APP/#REPORT · Sample UI playback (left)` | Recorded sample showcase inside app | Live app `/app/#report` recorded showcase (`cache-store`, `1 of 3 flaky tests cured`) |
| Deterministic bugs quarantined at `$0` | `test/money.test.ts` (`0/12`), `broken/broken.test.js` (`0/12`) | **Seeded demo repos** (`BlaZe08-Dev`, `shayki-organization`) | `docs/case-studies/flakeprint-demo-node/result.json` & `flaky-demo-jest/result.json` |
| Jest demo caveat | Synthetic `Math.random() < 0.4` / `GITHUB_RUN_ATTEMPT` throws | **Seeded synthetic demo** (`shayki-organization`) | Disclosed transparently in `docs/REAL_WORLD_RESULTS.md` |
| Live spend caps | `$0.15/shift`, `$1.00/day UTC`, `2/hr` per visitor, `6/hr` global, `8` suites max | Product config | `zerops.yaml` & live `/api/state` |
| Confidence framing | "20 or 50 clean runs only bound the flake rate, so humans always approve." | Honesty rule | Never claims "proven" certainty in VO or captions |
| Closing URL | Primary: `github.com/Sswastik60/NightShiftHackathon` (removed `app-1ab4-5173.prg1.zerops.app` from the end card so judges aren't confused by the `-5173` container port / hackathon sandbox subdomain, even though `Dockerfile` runs `NODE_ENV=production`) | Production repo | `git remote -v` |
