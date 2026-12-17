import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadConfig, loadDotEnv, resolveTirionExecutable } from "../src/config/env.mjs";
import { fetchSonarCloudSnapshot } from "../src/integrations/sonarqube-client.mjs";
import { parseDiagnosisJson } from "../src/integrations/tirion-adapter.mjs";
import { discoverTestFiles, scoutRepository, shuffleItems } from "../src/runner/chaos-scout.mjs";

test("loadDotEnv and loadConfig load env defaults cleanly without clobbering existing vars", () => {
  const dir = mkdtempSync(join(tmpdir(), "fc-env-"));
  const prevMax = process.env.FLAKECLINIC_MAX_SHIFT_USD;
  try {
    writeFileSync(
      join(dir, ".env"),
      [
        "# comment line",
        "FLAKECLINIC_HUNT_RUNS=12",
        "FLAKECLINIC_PROOF_RUNS='30'",
        'SONAR_ORG="demo-org"'
      ].join("\n")
    );
    process.env.FLAKECLINIC_MAX_SHIFT_USD = "4.25";
    delete process.env.FLAKECLINIC_HUNT_RUNS;
    delete process.env.FLAKECLINIC_PROOF_RUNS;

    loadDotEnv(join(dir, ".env"));
    const cfg = loadConfig(dir);

    assert.equal(cfg.maxShiftUsd, 4.25);
    assert.equal(cfg.huntRuns, 12);
    assert.equal(cfg.proofRuns, 30);
    assert.equal(cfg.sonarOrg, "demo-org");
    assert.ok(resolveTirionExecutable().length > 0);
  } finally {
    if (prevMax === undefined) delete process.env.FLAKECLINIC_MAX_SHIFT_USD;
    else process.env.FLAKECLINIC_MAX_SHIFT_USD = prevMax;
    delete process.env.FLAKECLINIC_HUNT_RUNS;
    delete process.env.FLAKECLINIC_PROOF_RUNS;
    delete process.env.SONAR_ORG;
    rmSync(dir, { recursive: true, force: true });
  }
});

test("parseDiagnosisJson parses fenced and raw JSON and rejects invalid payloads", () => {
  const fenced = [
    "Here is the diagnosis:",
    "```json",
    JSON.stringify({
      rootCauseCategory: "timing-race",
      summary: "Timer jitter around 25ms",
      targetFiles: ["src/a.mjs", "test/a.test.mjs"],
      fixStrategy: "Inject clock",
      isDeterministicAppBug: false,
      safeToAutoFix: true
    }),
    "```"
  ].join("\n");

  const parsed = parseDiagnosisJson(fenced);
  assert.equal(parsed.rootCauseCategory, "timing-race");
  assert.deepEqual(parsed.targetFiles, ["src/a.mjs", "test/a.test.mjs"]);
  assert.equal(parsed.safeToAutoFix, true);

  assert.throws(() => parseDiagnosisJson("no json here"), /lacked JSON object/);
});

test("discoverTestFiles, shuffleItems, and scoutRepository filter and classify suites", async () => {
  const dir = mkdtempSync(join(tmpdir(), "fc-scout-"));
  try {
    mkdirSync(join(dir, "test"), { recursive: true });
    mkdirSync(join(dir, "node_modules", "pkg"), { recursive: true });
    writeFileSync(join(dir, "package.json"), JSON.stringify({ type: "module" }));
    writeFileSync(
      join(dir, "test", "pass.test.mjs"),
      "import test from 'node:test'; import assert from 'node:assert/strict'; test('ok', () => assert.equal(1, 1));\n"
    );
    writeFileSync(
      join(dir, "test", "fail.test.mjs"),
      "import test from 'node:test'; import assert from 'node:assert/strict'; test('bad', () => assert.equal(1, 2));\n"
    );
    writeFileSync(join(dir, "node_modules", "pkg", "ignored.test.mjs"), "broken");

    const all = discoverTestFiles(dir);
    assert.deepEqual(all, ["test/fail.test.mjs", "test/pass.test.mjs"]);
    assert.equal(shuffleItems(all).length, 2);

    const progress = [];
    const report = await scoutRepository({
      targetDir: dir,
      runs: 2,
      onProgress: (p) => progress.push(p)
    });
    assert.equal(progress.length, 2);
    assert.equal(report.cleanSuites.length, 1);
    assert.equal(report.brokenSuites.length, 1);
    assert.equal(report.flakySuites.length, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("fetchSonarCloudSnapshot parses live payload and handles network failure gracefully", async () => {
  const realFetch = globalThis.fetch;
  try {
    globalThis.fetch = async (url) => {
      if (String(url).includes("qualitygates")) {
        return {
          ok: true,
          json: async () => ({ projectStatus: { status: "OK", conditions: [{ status: "OK" }] } })
        };
      }
      if (String(url).includes("issues")) {
        return {
          ok: true,
          json: async () => ({
            total: 1,
            issues: [{ key: "k1", rule: "js:S1", severity: "MINOR", type: "CODE_SMELL", component: "a", message: "m" }]
          })
        };
      }
      return {
        ok: true,
        json: async () => ({ component: { measures: [{ metric: "coverage", value: "88.4" }] } })
      };
    };

    const okSnap = await fetchSonarCloudSnapshot({
      hostUrl: "https://sonarcloud.io",
      projectKey: "demo_proj",
      token: "tok"
    });
    assert.equal(okSnap.reachable, true);
    assert.equal(okSnap.passed, true);
    assert.equal(okSnap.openIssueCount, 1);
    assert.equal(okSnap.measures.coverage, "88.4");

    globalThis.fetch = async () => {
      throw new Error("offline");
    };
    const errSnap = await fetchSonarCloudSnapshot({
      hostUrl: "https://sonarcloud.io",
      projectKey: "demo_proj"
    });
    assert.equal(errSnap.reachable, false);
    assert.equal(errSnap.qualityGateStatus, "UNAVAILABLE");
  } finally {
    globalThis.fetch = realFetch;
  }
});
