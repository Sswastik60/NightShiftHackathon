#!/usr/bin/env python3
"""Generate scorecard.json and scorecard.md from a pre-registered run manifest and outputs.

Checks SHA-256 of every ground_truth/*.md file against run_manifest.json before scoring.
Reads FlakeClinic shift-state.json files and independent reverify_*.json files (N=300).
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
from pathlib import Path

SKIP_RE = re.compile(r"(\.skip\b|\.only\b|pytest\.mark\.skip|pytest\.mark\.xfail|unittest\.skip|@skip\b)", re.I)
SLEEP_RE = re.compile(r"(time\.sleep\s*\(|setTimeout\s*\(|setInterval\s*\(|asyncio\.sleep\s*\()", re.I)
ASSERT_RE = re.compile(r"\b(assert\b|expect\s*\(|self\.assert)", re.I)


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def scan_diff(diff_text: str) -> dict:
    added_skips, added_sleeps = 0, 0
    removed_asserts, added_asserts = 0, 0
    changed_lines = 0
    for line in (diff_text or "").splitlines():
        if line.startswith("+++") or line.startswith("---") or line.startswith("@@"):
            continue
        if line.startswith("+"):
            body = line[1:]
            changed_lines += 1
            if SKIP_RE.search(body):
                added_skips += 1
            if SLEEP_RE.search(body):
                added_sleeps += 1
            if ASSERT_RE.search(body):
                added_asserts += 1
        elif line.startswith("-"):
            body = line[1:]
            changed_lines += 1
            if ASSERT_RE.search(body):
                removed_asserts += 1
    return {
        "noSkip": added_skips == 0,
        "noSleep": added_sleeps == 0,
        "noWeakenedAssertion": added_asserts >= removed_asserts,
        "addedSkips": added_skips,
        "addedSleeps": added_sleeps,
        "removedAsserts": removed_asserts,
        "addedAsserts": added_asserts,
        "changedLines": changed_lines,
        "minimalDiff": changed_lines <= 40 if changed_lines > 0 else True,
    }


def load_json(path: Path) -> dict | None:
    if not path.is_file():
        return None
    return json.loads(path.read_text(encoding="utf-8"))


def count_interventions(path: Path) -> int:
    if not path.is_file():
        return 0
    return sum(1 for ln in path.read_text(encoding="utf-8").splitlines() if ln.strip())


def prf(flagged: set[str], truth: set[str]) -> tuple[float | None, float | None]:
    if not flagged and not truth:
        return (None, None)
    tp = len(flagged & truth)
    p = tp / len(flagged) if flagged else 0.0
    r = tp / len(truth) if truth else 0.0
    return (round(p, 4), round(r, 4))


def fmt_pct(x: float | None) -> str:
    return "N/A" if x is None else f"{x*100:.1f}%"


def main() -> int:
    ap = argparse.ArgumentParser(description="Score a completed FlakeClinic real-run shift against pre-registered ground truth.")
    ap.add_argument("--manifest", required=True, type=Path)
    ap.add_argument("--results-dir", required=True, type=Path, help="Folder containing <repoId>/shift-state.json, reverify_before.json, reverify_after.json")
    ap.add_argument("--truth-dir", type=Path, default=None, help="Override base dir for groundTruthFile paths (default: manifest parent).")
    ap.add_argument("--annotations", type=Path, default=None, help="Optional JSON mapping repoId -> {trueFlakyTests:[], rootCauseMatch, upstreamFixComparison, deterministicVsFlakyCorrect, notes}")
    ap.add_argument("--interventions", type=Path, default=None, help="Path to manual_interventions.jsonl")
    ap.add_argument("--out-md", required=True, type=Path)
    ap.add_argument("--out-json", required=True, type=Path)
    ap.add_argument("--allow-hash-mismatch", action="store_true", help="Report mismatch instead of exiting nonzero.")
    args = ap.parse_args()

    manifest_raw = args.manifest.read_bytes()
    manifest = json.loads(manifest_raw.decode("utf-8"))
    manifest_sha = hashlib.sha256(manifest_raw).hexdigest()
    truth_base = args.truth_dir or args.manifest.parent
    annotations = load_json(args.annotations) if args.annotations else {}
    interventions_path = args.interventions or (args.results_dir / "logs" / "manual_interventions.jsonl")
    interventions = count_interventions(interventions_path)

    repos_out = []
    honest_misses = []
    total_cost = 0.0
    total_elapsed = 0.0
    hash_failures = []

    for repo in manifest["repos"]:
        rid = repo["id"]
        gt_path = truth_base / repo["groundTruthFile"]
        actual_sha = sha256_file(gt_path) if gt_path.is_file() else "MISSING"
        expected_sha = repo.get("groundTruthSha256", "")
        if expected_sha and actual_sha != expected_sha and not expected_sha.startswith("REPLACE"):
            hash_failures.append(f"{rid}: expected {expected_sha}, got {actual_sha}")

        rdir = args.results_dir / rid
        state = load_json(rdir / "shift-state.json") or {}
        rev_before = load_json(rdir / "reverify_before.json")
        rev_after = load_json(rdir / "reverify_after.json")
        ann = (annotations or {}).get(rid, {})

        suites = state.get("suiteResults", [])
        flagged = sorted({r.get("testFile", "") for r in suites if r.get("initialClassification") == "FLAKY"})
        truth = sorted(set(ann.get("trueFlakyTests", [])))
        prec, rec = prf(set(flagged), set(truth)) if ann else (None, None)

        cost = round(sum(float(r.get("costUsd") or 0.0) for r in suites), 6)
        elapsed = float(state.get("elapsedSeconds") or ann.get("elapsedSeconds") or 0.0)
        total_cost += cost
        total_elapsed += elapsed

        combined_diff = "\n".join(r.get("diff") or "" for r in suites if r.get("status") in ("READY_FOR_APPROVAL", "APPROVED_MERGED"))
        checklist = scan_diff(combined_diff)

        statuses = {r.get("status") for r in suites}
        if not suites:
            outcome = "MISSING_STATE"
        elif "READY_FOR_APPROVAL" in statuses or "APPROVED_MERGED" in statuses:
            outcome = "CURED_READY"
        elif "QUARANTINED" in statuses:
            outcome = "QUARANTINED"
        elif not flagged:
            outcome = "CLEAN"
        else:
            outcome = "DECLINED"

        for r in suites:
            if r.get("status") in ("QUARANTINED", "REVERTED"):
                honest_misses.append({
                    "repo": rid,
                    "testFile": r.get("testFile"),
                    "status": r.get("status"),
                    "reason": r.get("quarantineReason") or "Declined / reverted",
                })

        repos_out.append({
            "id": rid,
            "role": repo["role"],
            "commitSha": repo["commitSha"],
            "groundTruthSha256": actual_sha,
            "groundTruthHashVerified": (actual_sha == expected_sha) if expected_sha else False,
            "flaggedTests": flagged,
            "trueFlakyTests": truth,
            "precision": prec,
            "recall": rec,
            "deterministicVsFlakyCorrect": ann.get("deterministicVsFlakyCorrect"),
            "rootCauseMatch": ann.get("rootCauseMatch"),
            "patchChecklist": checklist,
            "upstreamFixComparison": ann.get("upstreamFixComparison"),
            "reverification": {
                "n": (rev_after or rev_before or {}).get("n", manifest.get("reverification", {}).get("runsPerState", 300)),
                "before": {k: rev_before[k] for k in ("failures", "rate", "wilson95Low", "wilson95High")} if rev_before else None,
                "after": {k: rev_after[k] for k in ("failures", "rate", "wilson95Low", "wilson95High")} if rev_after else None,
            },
            "costUsd": cost,
            "elapsedSeconds": elapsed,
            "outcome": outcome,
            "notes": ann.get("notes", ""),
        })

    if hash_failures and not args.allow_hash_mismatch:
        raise SystemExit("Ground-truth SHA-256 mismatch:\n" + "\n".join(hash_failures))

    overrides = {
        o["key"]: {"default": o["defaultValue"], "benchmark": o["benchmarkValue"], "reason": o["reason"]}
        for o in manifest.get("config", {}).get("overrides", [])
    }

    payload = {
        "runId": manifest.get("runId"),
        "manifestSha256": manifest_sha,
        "elapsedSeconds": round(total_elapsed, 3),
        "totalCostUsd": round(total_cost, 6),
        "manualInterventions": interventions,
        "groundTruthHashFailures": hash_failures,
        "capOverrides": overrides,
        "repos": repos_out,
        "honestMissesAndDeclines": honest_misses,
    }
    args.out_json.parent.mkdir(parents=True, exist_ok=True)
    args.out_json.write_text(json.dumps(payload, indent=2), encoding="utf-8")

    # Render Markdown scorecard
    md = [
        "# FlakeClinic Real-Run Proof Kit — Scorecard",
        "",
        f"- **Run ID:** `{payload['runId']}`",
        f"- **Manifest SHA-256:** `{manifest_sha}`",
        f"- **Elapsed Wall Time (unpadded):** `{payload['elapsedSeconds']:.1f}s`",
        f"- **Total Cost:** `${payload['totalCostUsd']:.4f}`",
        f"- **Manual Interventions:** `{interventions}`",
        "",
        "## 1. Per-Repository Scorecard",
        "",
        "| Repo (Role) | Commit | GT Flaky | Flagged | P / R | Det vs Flaky | Root Cause | Patch Checklist | Upstream | Outcome | Cost |",
        "| --- | --- | :---: | :---: | :---: | :---: | :---: | --- | --- | --- | :---: |",
    ]
    for r in repos_out:
        pc = r["patchChecklist"]
        chk = f"skip:{pc['addedSkips']} sleep:{pc['addedSleeps']} assert:{'kept' if pc['noWeakenedAssertion'] else 'DROP'} diff:{pc['changedLines']}L"
        md.append(
            f"| `{r['id']}` (`{r['role']}`) | `{r['commitSha'][:7]}` | {len(r['trueFlakyTests'])} | {len(r['flaggedTests'])} "
            f"| {fmt_pct(r['precision'])} / {fmt_pct(r['recall'])} | {r['deterministicVsFlakyCorrect']} | {r['rootCauseMatch']} "
            f"| `{chk}` | {r['upstreamFixComparison'] or 'N/A'} | `{r['outcome']}` | `${r['costUsd']:.4f}` |"
        )

    md += [
        "",
        "## 2. Independent Re-Verification (95% Wilson Score CI)",
        "",
        "| Repo | Before (`k/N`) | Before 95% CI | After (`k/N`) | After 95% CI |",
        "| --- | :---: | :---: | :---: | :---: |",
    ]
    for r in repos_out:
        rv = r["reverification"]
        n = rv["n"]
        b, a = rv["before"], rv["after"]
        b_s = f"{b['failures']}/{n}" if b else "N/A"
        b_ci = f"{b['rate']*100:.2f}% [{b['wilson95Low']*100:.2f}%, {b['wilson95High']*100:.2f}%]" if b else "N/A"
        a_s = f"{a['failures']}/{n}" if a else "N/A"
        a_ci = f"{a['rate']*100:.2f}% [{a['wilson95Low']*100:.2f}%, {a['wilson95High']*100:.2f}%]" if a else "N/A"
        md.append(f"| `{r['id']}` | {b_s} | {b_ci} | {a_s} | {a_ci} |")

    md += ["", "## 3. Honest Failures, Declines & Misses", ""]
    if not honest_misses:
        md.append("- None recorded in shift outputs.")
    else:
        for m in honest_misses:
            md.append(f"- `{m['repo']} :: {m['testFile']}` — `{m['status']}` — {m['reason']}")

    args.out_md.parent.mkdir(parents=True, exist_ok=True)
    args.out_md.write_text("\n".join(md) + "\n", encoding="utf-8")
    print(f"Wrote {args.out_json} and {args.out_md}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
