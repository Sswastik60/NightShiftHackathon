# FlakeClinic v2.0 — Product Demo Shot List

- **Format:** `1920×1080`, `30fps`, H.264 MP4 (`crf 17`, `preset slow`, `yuv420p`, AAC `192k`, `+faststart`)
- **Target Runtime:** **~2:48** (hard cap `2:55`; actual durations locked to Whisper word timings after TTS generation)
- **Palette:** Dusk Wave (`#030807` bg · `#0f4a42` deep teal · `#4fd18b` emerald · `#ff6f59` coral · `#ff9a85` soft coral · `#F4F7F5` text)
- **Typography:** Inter Tight (display, bundled local `@font-face` or self-contained copy) + JetBrains Mono (labels/hashes/diffs)
- **Voiceover:** ~385 words (`en-US-AndrewNeural` default @ `-4%`, auditioning 2–3 Neural voices before lock)

| # | Scene (`id`) | Target | Visual / Footage Source | Camera & Motion Framing | Hero Motion Moment |
| :---: | --- | :---: | --- | --- | --- |
| 1 | **Cold Open** (`cold-open`) | `0:00–0:08` | Pure `#030807` canvas + kinetic CI status line | Static grid, hairline scanline, no logo | `PASS → FAIL → PASS` status flip on identical commit hash `7a9f3c2` |
| 2 | **The Problem** (`problem`) | `0:08–0:28` | Motion graphics (retry loop, `.skip` villain, 2 verified stat cards) | Full-bleed typographic stage; subtle lateral drift | `it.skip(...)` coral strikethrough + `150,000+` dev hours counter |
| 3 | **The Reveal** (`reveal`) | `0:28–0:44` | `clips/01-hero.mp4` (live hero, WebGL glass cross) | Flash cut → full-bleed → slow push-in (`1.0 → 1.08`) | Logo lockup + exact tagline reveal over sunlit teal/coral glass cross |
| 4 | **How It Works** (`how-it-works`) | `0:44–1:09` | Designed glass SVG pipeline + `network=none` sandbox cutaway | Centered 16:9 stage with 2-beat shift to container cutaway | Light pulse traveling across `DETECT → ISOLATE → DIAGNOSE → CURE → VERIFY → REPORT` + coral `BLOCKED` packet |
| 5 | **The 8 Agents** (`agents`) | `1:09–2:01` | `clips/02-stack-tour.mp4` + `03..10-mod-*.mp4` + `clips/11-app-agents.mp4` | Never hold one framing > 3s: card-stack scroll, rounded glass frame, lateral drifts, 3 PiP highlight-ring zoom crops, live 5-agent app view | Hue-reactive emerald/teal/coral frame edge matching each live module (`01`–`08`) |
| 6 | **Proof** (`proof`) | `2:01–2:26` | `clips/12-app-connect.mp4`, `clips/13-app-report.mp4`, verified case-study stills (`flakeprint-demo-node` & live Zerops `test_notifier.py`) | Split glass diff stage + full-bleed Morning Report push-in | Coral/emerald animated code diff (`await done;`) + 4×5 verification grid flipping `20/20` |
| 7 | **Why Trust It** (`trust`) | `2:26–2:43` | 3 glass trust pillars + PiP crop on live `/app/#connect` spend-cap strip | Staggered 3-column reveal + crisp zoom crop on `$0.15 / $1.00` caps | Animated emerald highlight ring around live spend caps + human-gate button pair |
| 8 | **Close** (`close`) | `2:43–2:52` | `clips/01-hero.mp4` silhouette tail | Slow pull-back (`1.08 → 1.0`), hold >= 2.0s dead still | Clean logo + exact tagline + live URL → 0.8s fade to `#030807` |

## Clips to Capture (Headed Chromium `1920×1080`, GPU WebGL, Conformed `30fps -g 15`)
1. `01-hero.mp4` (12s) — Hero landing stage, subtle eased mouse sweep catching glass cross highlights
2. `02-stack-tour.mp4` (14s) — Smooth scroll across 3D glass card stack showing emerald/coral hue shifts
3. `03-mod-chaos.mp4` (9s) — `/works/chaos-scout` animated bar backdrop + detail copy
4. `04-mod-diag.mp4` (9s) — `/works/diagnostician` JSON trace schema + detail copy
5. `05-mod-surgeon.mp4` (9s) — `/works/surgeon` worktree diff card
6. `06-mod-verifier.mp4` (9s) — `/works/dual-verifier` rotating `50/50` ring dial
7. `07-mod-officer.mp4` (9s) — `/works/morning-officer` handover ledger
8. `08-mod-omega.mp4` (9s) — `/works/omega-recovery` checkpoint diagram
9. `09-mod-sonar.mp4` (9s) — `/works/sonar-gate` quality matrix
10. `10-mod-sandbox.mp4` (9s) — `/works/docker-sandbox` container isolation visual
11. `11-app-agents.mp4` (10s) — `/app/#agents` live 5-agent shift cards with smooth scroll across stations
12. `12-app-connect.mp4` (10s) — `/app/#connect` live `Tirion AI Live · $0.15/shift cap` strip + repo selector
13. `13-app-report.mp4` (10s) — `/app/#report` Morning Report table + clicking into diff modal

## Transitions (Max 3 Shader/Flash Seams)
1. `problem → reveal`: 4-frame dip/flash cut into the teal/coral glass cross
2. `how-it-works → agents`: subtle horizontal whip blur into the 3D card stack
3. `proof → trust`: dip cut into the live caps strip
*(All other seams use clean directional motion cuts or zoom match cuts.)*
