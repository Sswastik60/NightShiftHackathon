#!/usr/bin/env python3
"""Independent N=300 fresh-process re-verification with randomized order & PYTHONHASHSEED.

Does NOT read or reuse FlakeClinic's internal proof counters.
Reports exact failure counts and 95% Wilson score confidence intervals.
"""
from __future__ import annotations

import argparse
import json
import math
import os
import random
import subprocess
import sys
import time
from pathlib import Path

Z_95 = 1.959963984540054


def wilson_ci(failures: int, n: int, z: float = Z_95) -> tuple[float, float, float]:
    """Return (rate, low, high) in [0, 1] using the Wilson score interval."""
    if n <= 0:
        return (0.0, 0.0, 1.0)
    p = failures / n
    z2 = z * z
    denom = 1.0 + z2 / n
    center = (p + z2 / (2.0 * n)) / denom
    margin = (z * math.sqrt((p * (1.0 - p) + z2 / (4.0 * n)) / n)) / denom
    return (p, max(0.0, center - margin), min(1.0, center + margin))


def collect_nodeids(python_exe: str, repo: Path, target: str, timeout: int) -> list[str]:
    cmd = [python_exe, "-m", "pytest", target, "--collect-only", "-q", "-p", "no:cacheprovider"]
    proc = subprocess.run(cmd, cwd=repo, capture_output=True, text=True, timeout=timeout)
    nodeids = [
        line.strip()
        for line in proc.stdout.splitlines()
        if "::" in line and not line.startswith("=")
    ]
    if proc.returncode not in (0, 5) or not nodeids:
        # Fall back to running target directly if custom collection output omits "::"
        return [target]
    return nodeids


def main() -> int:
    ap = argparse.ArgumentParser(description="Independent N-run flake rate verifier (Wilson 95% CI).")
    ap.add_argument("--repo", required=True, type=Path, help="Path to checked-out repo.")
    ap.add_argument("--target", required=True, help="Pytest file or nodeid to verify.")
    ap.add_argument("--label", required=True, choices=("before", "after"))
    ap.add_argument("--runs", type=int, default=300, help="Fresh-process run count (default: 300).")
    ap.add_argument("--python", default=sys.executable, help="Python executable for pytest.")
    ap.add_argument("--timeout", type=int, default=60, help="Per-run timeout in seconds.")
    ap.add_argument("--seed", type=int, default=20261221, help="Master PRNG seed for reproducibility.")
    ap.add_argument("--out", required=True, type=Path, help="Output JSON path.")
    ap.add_argument("--log-dir", type=Path, default=None, help="Optional dir to save failing run logs.")
    args = ap.parse_args()

    repo = args.repo.resolve()
    if not repo.is_dir():
        raise SystemExit(f"Repo directory not found: {repo}")

    rng = random.Random(args.seed)
    nodeids = collect_nodeids(args.python, repo, args.target, args.timeout)
    if args.log_dir:
        args.log_dir.mkdir(parents=True, exist_ok=True)

    runs_out: list[dict] = []
    failures = 0
    started_utc = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    t0 = time.monotonic()

    for i in range(1, args.runs + 1):
        order = list(nodeids)
        if len(order) > 1:
            rng.shuffle(order)
        hash_seed = rng.randint(1, 4294967294)
        env = dict(os.environ)
        env["PYTHONHASHSEED"] = str(hash_seed)
        cmd = [args.python, "-m", "pytest", *order, "-q", "--tb=short", "-p", "no:cacheprovider"]

        rt0 = time.monotonic()
        try:
            proc = subprocess.run(cmd, cwd=repo, env=env, capture_output=True, text=True, timeout=args.timeout)
            rc = proc.returncode
            out_text = proc.stdout + ("\n--- STDERR ---\n" + proc.stderr if proc.stderr else "")
        except subprocess.TimeoutExpired as exc:
            rc = 124
            out_text = f"TIMEOUT after {args.timeout}s\n{exc.stdout or ''}\n{exc.stderr or ''}"
        dur = round(time.monotonic() - rt0, 3)

        passed = rc == 0
        if not passed:
            failures += 1
            if args.log_dir:
                (args.log_dir / f"{args.label}_run_{i:03d}_rc{rc}.log").write_text(out_text, encoding="utf-8")

        runs_out.append({
            "run": i,
            "hashSeed": hash_seed,
            "exitCode": rc,
            "passed": passed,
            "durationSec": dur,
            "orderSample": order[:5],
        })
        if i % 50 == 0 or i == args.runs:
            print(f"[{args.label}] {i}/{args.runs} complete · failures={failures}", flush=True)

    elapsed = round(time.monotonic() - t0, 3)
    rate, lo, hi = wilson_ci(failures, args.runs)
    summary = {
        "schemaVersion": "1.0.0",
        "repo": str(repo),
        "target": args.target,
        "label": args.label,
        "masterSeed": args.seed,
        "startedAtUtc": started_utc,
        "elapsedSeconds": elapsed,
        "n": args.runs,
        "failures": failures,
        "passes": args.runs - failures,
        "rate": round(rate, 6),
        "wilson95Low": round(lo, 6),
        "wilson95High": round(hi, 6),
        "wording": (
            f"verified across {args.runs} independent runs "
            f"({failures}/{args.runs} failed; {rate*100:.2f}% "
            f"[95% Wilson CI: {lo*100:.2f}%, {hi*100:.2f}%])"
        ),
        "runs": runs_out,
    }
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(f"DONE: {summary['wording']} -> {args.out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
