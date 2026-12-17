import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { validateTargetInput } from "../src/config/env.mjs";
import { inspectCandidateDiff } from "../src/guards/ast-diff-guard.mjs";
import { runLocalSonarPreGate } from "../src/integrations/sonarqube-client.mjs";
import { classifySuiteResults, computeBoundedRate } from "../src/runner/chaos-scout.mjs";

test("computeBoundedRate enforces [0, 100] invariant under edge inputs", () => {
  assert.equal(computeBoundedRate(0, 0), 0);
  assert.equal(computeBoundedRate(-5, 20), 0);
  assert.equal(computeBoundedRate(55, 50), 100);
  assert.equal(computeBoundedRate(13, 20), 65);
  assert.equal(computeBoundedRate(Number.NaN, 20), 0);
});

test("classifySuiteResults separates clean, flaky, and deterministic broken suites", () => {
  assert.equal(classifySuiteResults(20, 20), "DETERMINISTIC_PASS");
  assert.equal(classifySuiteResults(14, 20), "FLAKY");
  assert.equal(classifySuiteResults(0, 20), "DETERMINISTIC_FAIL");
  assert.throws(() => classifySuiteResults(0, 0));
});

test("inspectCandidateDiff blocks .skip, assertion drops, commented asserts, and test sleep hacks", () => {
  const skipDiff = [
    "+++ b/test/foo.test.mjs",
    "@@ -1,3 +1,3 @@",
    "-test('works', () => {",
    "+test.skip('works', () => {"
  ].join("\n");
  assert.equal(inspectCandidateDiff(skipDiff).allowed, false);

  const commentedAssertDiff = [
    "+++ b/test/foo.test.mjs",
    "@@ -1,3 +1,3 @@",
    "-  assert.equal(a, b);",
    "+  // assert.equal(a, b);"
  ].join("\n");
  const commentCheck = inspectCandidateDiff(commentedAssertDiff);
  assert.equal(commentCheck.allowed, false);
  assert.match(commentCheck.violations.join(" "), /Assertion count dropped/);

  const sleepHackDiff = [
    "+++ b/test/foo.test.mjs",
    "@@ -1,2 +1,3 @@",
    "+  await new Promise((r) => setTimeout(r, 500));"
  ].join("\n");
  assert.equal(inspectCandidateDiff(sleepHackDiff).allowed, false);

  const cleanFixDiff = [
    "+++ b/src/batch-order.mjs",
    "@@ -1,6 +1,5 @@",
    "-  const results = [];",
    "-  await Promise.all(items.map(async (item) => { results.push(await fn(item)); }));",
    "-  return results;",
    "+  return Promise.all(items.map((item) => fn(item)));"
  ].join("\n");
  assert.equal(inspectCandidateDiff(cleanFixDiff).allowed, true);
});

test("validateTargetInput blocks SSRF private/loopback URLs and allows valid targets", () => {
  assert.throws(() => validateTargetInput("http://127.0.0.1:8080/repo"), /Blocked private/);
  assert.throws(() => validateTargetInput("http://169.254.169.254/latest/meta-data"), /Blocked private/);
  assert.throws(() => validateTargetInput("http://10.0.0.5/repo"), /Blocked private/);
  assert.throws(() => validateTargetInput("http://192.168.1.10/repo"), /Blocked private/);
  const pub = validateTargetInput("https://github.com/Sswastik60/NightShiftHackathon.git");
  assert.equal(pub.kind, "git-url");
});

test("runLocalSonarPreGate catches security smells and passes clean code", () => {
  const dir = mkdtempSync(join(tmpdir(), "fc-sonar-pre-"));
  try {
    writeFileSync(join(dir, "bad.mjs"), 'const x = eval("1+1");\n');
    writeFileSync(join(dir, "good.mjs"), "export function add(a, b) { return a + b; }\n");

    const bad = runLocalSonarPreGate({ worktreeDir: dir, files: ["bad.mjs"] });
    assert.equal(bad.passed, false);
    assert.equal(bad.findings[0].rule, "js:S1523");

    const good = runLocalSonarPreGate({ worktreeDir: dir, files: ["good.mjs"] });
    assert.equal(good.passed, true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
