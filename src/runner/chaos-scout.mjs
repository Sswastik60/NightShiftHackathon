import { spawn } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";

const SKIP_DIRS = new Set(["node_modules", ".git", ".tmp-worktrees", ".omega", ".tirion", "coverage"]);

/**
 * Clamp and round a percentage rate to [0, 100].
 * @param {number} passed
 * @param {number} total
 * @returns {number}
 */
export function computeBoundedRate(passed, total) {
  if (!Number.isFinite(passed) || !Number.isFinite(total) || total <= 0) {
    return 0;
  }
  const clampedPassed = Math.max(0, Math.min(passed, total));
  const pct = (clampedPassed / total) * 100;
  return Math.min(100, Math.max(0, Number(pct.toFixed(1))));
}

/**
 * Classify a test suite from its stress-pass counts.
 * @param {number} passed
 * @param {number} total
 * @returns {"DETERMINISTIC_PASS" | "FLAKY" | "DETERMINISTIC_FAIL"}
 */
export function classifySuiteResults(passed, total) {
  if (total <= 0) {
    throw new Error("Total test iterations must be positive.");
  }
  if (passed >= total) return "DETERMINISTIC_PASS";
  if (passed <= 0) return "DETERMINISTIC_FAIL";
  return "FLAKY";
}

/**
 * Recursively find *.test.mjs / *.test.js files in a target repository.
 * @param {string} targetDir
 * @param {string | null} filter
 * @returns {string[]}
 */
export function discoverTestFiles(targetDir, filter = null) {
  const results = [];
  const visit = (dir) => {
    if (!existsSync(dir)) return;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name)) {
          visit(join(dir, entry.name));
        }
        continue;
      }
      if (/\.test\.(mjs|js|cjs)$/i.test(entry.name)) {
        const rel = relative(targetDir, join(dir, entry.name)).replaceAll("\\", "/");
        if (!filter || rel.includes(filter)) {
          results.push(rel);
        }
      }
    }
  };
  visit(targetDir);
  return results.sort((a, b) => a.localeCompare(b));
}

/**
 * Fisher-Yates shuffle returning a new array for order-independent stress testing.
 * @template T
 * @param {readonly T[]} items
 * @returns {T[]}
 */
export function shuffleItems(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Run a single node --test file once with bounded timeout and capture failure details.
 * @param {{ targetDir: string, testFile: string, timeoutMs?: number, iteration?: number }} opts
 * @returns {Promise<{ ok: boolean, durationMs: number, excerpt: string }>}
 */
export function runSingleTestIteration({ targetDir, testFile, timeoutMs = 10_000, iteration = 1, env = process.env, signal }) {
  const started = Date.now();
  return new Promise((resolve) => {
    let stdout = "";
    let stderr = "";
    let settled = false;

    const childEnv = {
      ...env,
      FLAKECLINIC_STRESS_ITERATION: String(iteration)
    };
    delete childEnv.NODE_TEST_CONTEXT;

    const child = spawn(process.execPath, ["--test", testFile], {
      cwd: targetDir,
      signal, windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
      env: childEnv
    });

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        child.kill("SIGKILL");
        resolve({
          ok: false,
          durationMs: Date.now() - started,
          excerpt: `Timed out after ${timeoutMs}ms running ${testFile}`
        });
      }
    }, timeoutMs);

    child.stdout.on("data", (chunk) => {
      if (stdout.length < 4000) stdout += chunk.toString("utf8");
    });
    child.stderr.on("data", (chunk) => {
      if (stderr.length < 4000) stderr += chunk.toString("utf8");
    });

    child.on("close", (code) => {
      clearTimeout(timer);
      if (settled) return;
      settled = true;
      const combined = `${stderr}\n${stdout}`.trim();
      resolve({
        ok: code === 0,
        durationMs: Date.now() - started,
        excerpt: code === 0 ? "" : combined.slice(-1200)
      });
    });

    child.on("error", (err) => {
      clearTimeout(timer);
      if (settled) return;
      settled = true;
      resolve({
        ok: false,
        durationMs: Date.now() - started,
        excerpt: err.message
      });
    });
  });
}

/**
 * Stress-hunt flaky tests in a repository over N iterations.
 * @param {{ targetDir: string, runs?: number, filter?: string | null, timeoutMs?: number, onProgress?: (info: object) => void }} opts
 */
export async function scoutRepository({
  targetDir,
  runs = 20,
  filter = null,
  timeoutMs = 10_000,
  files = null,
  runIteration = runSingleTestIteration,
  onIteration = null,
  onProgress = null
}) {
  const testFiles = files ?? discoverTestFiles(targetDir, filter);
  if (testFiles.length === 0) {
    throw new Error(`No test files found under ${targetDir}${filter ? ` matching "${filter}"` : ""}`);
  }

  const stats = new Map(
    testFiles.map((file) => [
      file,
      { testFile: file, passed: 0, failed: 0, total: runs, durationsMs: [], sampleError: "" }
    ])
  );

  for (let i = 1; i <= runs; i += 1) {
    const ordered = shuffleItems(testFiles);
    for (const file of ordered) {
      const outcome = await runIteration({ targetDir, testFile: file, timeoutMs, iteration: i });
      const entry = stats.get(file);
      entry.durationsMs.push(outcome.durationMs);
      if (outcome.ok) {
        entry.passed += 1;
      } else {
        entry.failed += 1;
        if (!entry.sampleError && outcome.excerpt) {
          entry.sampleError = outcome.excerpt;
        }
      }
      onIteration?.({ testFile: file, iteration: i, passed: entry.passed, total: runs, ok: outcome.ok });
    }
    if (onProgress) {
      onProgress({ iteration: i, totalRuns: runs, suiteCount: testFiles.length });
    }
  }

  const suites = [...stats.values()].map((s) => {
    const avgMs = Math.round(s.durationsMs.reduce((a, b) => a + b, 0) / Math.max(1, s.durationsMs.length));
    return {
      testFile: s.testFile,
      passed: s.passed,
      failed: s.failed,
      total: s.total,
      passRatePct: computeBoundedRate(s.passed, s.total),
      classification: classifySuiteResults(s.passed, s.total),
      avgDurationMs: avgMs,
      sampleError: s.sampleError
    };
  });

  return {
    targetDir,
    runs,
    scannedAt: new Date().toISOString(),
    suites,
    flakySuites: suites.filter((s) => s.classification === "FLAKY"),
    brokenSuites: suites.filter((s) => s.classification === "DETERMINISTIC_FAIL"),
    cleanSuites: suites.filter((s) => s.classification === "DETERMINISTIC_PASS")
  };
}

/**
 * Prove determinism by running a candidate suite N consecutive times (default 50).
 * @param {{ targetDir: string, testFile: string, runs?: number, timeoutMs?: number, stopOnFailure?: boolean }} opts
 */
export async function verifyDeterminism({
  targetDir,
  testFile,
  runs = 50,
  timeoutMs = 10_000,
  runIteration = runSingleTestIteration,
  onIteration = null,
  stopOnFailure = true
}) {
  let passed = 0;
  let failed = 0;
  let sampleError = "";
  const durations = [];

  for (let i = 1; i <= runs; i += 1) {
    const outcome = await runIteration({ targetDir, testFile, timeoutMs, iteration: i });
    durations.push(outcome.durationMs);
    onIteration?.({ testFile, iteration: i, passed: passed + Number(outcome.ok), total: runs, ok: outcome.ok });
    if (outcome.ok) {
      passed += 1;
    } else {
      failed += 1;
      if (!sampleError) sampleError = outcome.excerpt;
      if (stopOnFailure) break;
    }
  }

  const executed = passed + failed;
  return {
    testFile,
    requiredRuns: runs,
    executedRuns: executed,
    passed,
    failed,
    deterministic: failed === 0 && passed === runs,
    passRatePct: computeBoundedRate(passed, runs),
    avgDurationMs: Math.round(durations.reduce((a, b) => a + b, 0) / Math.max(1, durations.length)),
    sampleError
  };
}
