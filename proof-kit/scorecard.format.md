# FlakeClinic Real-Run Proof Kit — Scorecard Format

> **Status:** Pre-run template. Do **not** read or tune FlakeClinic against any `ground_truth/*.md` file prior to shift completion.  
> **Run ID:** `<runId>` · **Manifest Commit:** `<url>` · **Elapsed Wall Time:** `<real elapsed HH:MM:SS — never padded or compressed>`

---

## 1. Per-Repository Scorecard

| Repo (Role) | Commit SHA | Ground-Truth Flaky | Flagged by FlakeClinic | Precision / Recall | Deterministic vs Flaky Correct? | Root-Cause Category Match | Patch Checklist | Upstream Fix Match | Cost (USD) | Elapsed |
| --- | --- | :---: | :---: | :---: | :---: | :---: | --- | --- | :---: | :---: |
| `pydu-prefix` (`upstream_fix_replay`) | `<sha7>` | `<k>` | `<m>` | `<P> / <R>` | Yes / No | Yes / No / N/A | `skip:0 sleep:0 assert:kept min:Y/N` | Exact / Equivalent / Partial / Divergent / Declined | `$0.xxxx` | `MM:SS` |
| `randomfiletree` (`known_low_rate_flaky`) | `<sha7>` | `<k>` | `<m>` | `<P> / <R>` | Yes / No | Yes / No / N/A | `...` | N/A | `$0.xxxx` | `MM:SS` |
| `yamicache` (`known_order_dependent`) | `<sha7>` | `<k>` | `<m>` | `<P> / <R>` | Yes / No | Yes / No / N/A | `...` | N/A | `$0.xxxx` | `MM:SS` |
| `penman-control` (`negative_control`) | `<sha7>` | `0` | `<m>` *(must be `0`)* | Pass / False Positives | Yes / No | N/A | N/A | N/A | `$0.xxxx` | `MM:SS` |
| `wildcard` (`wildcard`) | `<sha7>` | `<k>` | `<m>` | `<P> / <R>` | Yes / No | Yes / No / N/A | `...` | N/A | `$0.xxxx` | `MM:SS` |

---

## 2. Independent Re-Verification (`N = 300` Fresh Processes, Randomized Order & `PYTHONHASHSEED`)

> Never reuse FlakeClinic's internal `20×` or `50×` counts here. Report 95% Wilson confidence intervals.  
> **Wording rule:** Never write `"proven"` — write **`"verified across 300 independent runs"`** with the Wilson interval.

| Repo / Target Test | Pre-Patch Failures (`k / 300`) | Pre-Patch Flake Rate (95% Wilson CI) | Post-Patch Failures (`k / 300`) | Post-Patch Flake Rate (95% Wilson CI) | Note |
| --- | :---: | :---: | :---: | :---: | --- |
| `<repo> :: <test_id>` | `<k>/300` | `<p>% [lo%, hi%]` | `<k>/300` | `<p>% [lo%, hi%]` | Independent rerun log link |

*(Reference rule of thumb: `0/20` yields 95% Wilson upper bound ≈ `16.1%`; `0/50` ≈ `7.1%`; `0/300` ≈ `1.3%`.)*

---

## 3. Honest Failures, Declines & Misses

List **every** test FlakeClinic missed, misclassified, quarantined, declined to fix, or patched imperfectly — never omit failures.

- `<repo> :: <test_id>` — `<missed / false positive / quarantined / wrong root cause / blocked by AST guard>` — `<exact reason + artifact link>`

---

## 4. Config Overrides & Manual Interventions

- **Cap overrides used:** list every env var differing from released defaults (`FLAKECLINIC_MAX_SHIFT_USD`, `FLAKECLINIC_DAILY_USD_CAP`, `FLAKECLINIC_MAX_AI_SHIFTS_PER_HOUR`, `FLAKECLINIC_MAX_AI_FILES`).
- **Manual interventions (`logs/manual_interventions.jsonl`):** `<count>` *(expected: `0`; any hidden intervention invalidates the run).*

---

## 5. Companion Machine-Readable Schema (`scorecard.json`)

```json
{
  "runId": "<runId>",
  "manifestSha256": "<sha256>",
  "elapsedSeconds": 0,
  "totalCostUsd": 0.0,
  "manualInterventions": 0,
  "capOverrides": {},
  "repos": [
    {
      "id": "<repoId>",
      "role": "upstream_fix_replay | known_low_rate_flaky | known_order_dependent | negative_control | wildcard",
      "commitSha": "<sha>",
      "groundTruthSha256": "<sha256>",
      "flaggedTests": [],
      "trueFlakyTests": [],
      "precision": null,
      "recall": null,
      "deterministicVsFlakyCorrect": true,
      "rootCauseMatch": null,
      "patchChecklist": {
        "noSkip": true,
        "noSleep": true,
        "noWeakenedAssertion": true,
        "minimalDiff": true
      },
      "upstreamFixComparison": null,
      "reverification": {
        "n": 300,
        "before": { "failures": 0, "rate": 0.0, "wilson95Low": 0.0, "wilson95High": 0.0 },
        "after": { "failures": 0, "rate": 0.0, "wilson95Low": 0.0, "wilson95High": 0.0 }
      },
      "costUsd": 0.0,
      "elapsedSeconds": 0,
      "outcome": "CURED_READY | QUARANTINED | CLEAN | DECLINED | ERROR",
      "notes": ""
    }
  ],
  "honestMissesAndDeclines": []
}
```
