import assert from "node:assert/strict";
import test from "node:test";
import { buildMorningReport } from "../src/report/morning-report.mjs";
import { neighbors, populateStreet } from "../web/src/neighbors.mjs";
import { headline, readReport, readServerShift } from "../web/src/report.mjs";
import { AGENT_DEFS, deriveClinicSnapshot } from "../web/src/pixelClinic.js";
import { mapWeatherCondition, resolveTimeOfDay } from "../web/src/weather.js";
import recording from "../web/src/recorded-shift.json" with { type: "json" };

test("the recorded shift links all 14 neighbors to six suites and exactly one fix", () => {
  const report = readReport(recording);
  const street = populateStreet(report, true);
  assert.equal(street.length, 14);
  assert.equal(new Set(street.map(p => p.role)).size, street.length);
  assert.deepEqual(new Set(street.map(p => p.test)), new Set(report.tests));
  assert.equal(report.flaky, 3);
  assert.equal(report.quarantined, 4);
  const fixes = street.filter(p => p.test.proof);
  assert.equal(fixes.length, 1);
  assert.equal(fixes[0].test.name, "cache-store");
  assert.deepEqual(fixes[0].test.initial, [1, 10]);
  assert.deepEqual(fixes[0].test.proof, [20, 20]);
  assert.match(headline(report)[1], /spot it/);
  for (const { box: [x, y, w, h], portrait: [cx, cy] } of street) {
    assert.ok(x >= 0 && y >= 0 && x + w <= 1536 && y + h <= 1024);
    assert.ok(cx > x && cx < x + w && cy > y && cy < y + h);
  }
});

test("the reader accepts the CLI schema and keeps planned proof counts out of quarantine and clean rows", () => {
  const report = readReport(buildMorningReport({
    shiftId: "filtered",
    maxShiftUsd: 2.5,
    suiteResults: [
      { ...recording.quarantined[0], testFile: "tests/jobs.test.js", proofTotal: 50 },
      { ...recording.clean[0], testFile: "tests/queue.test.cjs" },
    ],
  }));
  assert.equal(report.fixes, 0);
  assert.ok(report.tests.every(row => row.proof === null));
  assert.match(headline(report)[1], /went wrong/);
  const street = populateStreet(report, false);
  assert.equal(street.length, neighbors.length);
  assert.ok(street.every(person => person.clue.includes(person.test.name)));
  assert.deepEqual(street.slice(0, 3).map(person => person.test.name), ["jobs", "queue", "jobs"]);
});

test("the CLI puts merged patches in readyForApproval but the reader preserves the final decision", () => {
  const merged = { ...recording.readyForApproval[0], status: "APPROVED_MERGED" };
  const report = readReport(buildMorningReport({ suiteResults: [merged] }));
  assert.equal(report.tests[0].status, "APPROVED_MERGED");
  assert.equal(report.fixes, 1);
  assert.equal(report.gate, "");
});

test("clean and multi-fix reports use their own hooks and rerun totals", () => {
  const clean = readReport({ ...recording, readyForApproval: [], quarantined: [] });
  assert.match(headline(clean)[0], /Every test passed/);
  const other = { ...recording.readyForApproval[0], testFile: "fetch.test.mjs", proofPassed: 50, proofTotal: 50 };
  const two = readReport({ ...recording, readyForApproval: [...recording.readyForApproval, other] });
  assert.equal(two.fixes, 2);
  assert.deepEqual(two.tests[1].proof, [50, 50]);
  assert.match(headline(two)[1], /find them/);
});

test("invalid files and incomplete proofs cannot be displayed as successes", () => {
  for (const invalid of [null, {}, { ...recording, schemaVersion: 2 }, { ...recording, completedAt: "" },
    { ...recording, readyForApproval: [], clean: [], quarantined: [] }]) {
    assert.throws(() => readReport(invalid));
  }
  for (const patch of [{ initialPassed: -1 }, { initialPassed: 20 }, { proofPassed: 19 },
    { proofTotal: 0 }, { testFile: null }, { status: "QUARANTINED" }]) {
    const testCase = { ...recording.readyForApproval[0], ...patch };
    assert.throws(() => readReport({ ...recording, readyForApproval: [testCase] }));
  }
});

test("readServerShift preserves diff, executiveSummary, and review metadata cleanly", () => {
  const shift = readServerShift({
    id: "shift-1",
    repo: "owner/repo",
    branch: "main",
    demo: false,
    canWrite: true,
    report: {
      completedAt: "2026-12-18T18:00:00.000Z",
      recoveries: 1,
      sweeps: 2,
      executiveSummary: "1 of 1 flaky test cured.",
      sonarQube: { qualityGateStatus: "OK" },
      usage: { totalCostUsd: 0.042 },
      budget: 2.5,
      items: [
        {
          id: "test-a-test-mjs",
          testFile: "test/a.test.mjs",
          status: "READY_FOR_APPROVAL",
          initialPassed: 2,
          initialTotal: 20,
          proofPassed: 50,
          proofTotal: 50,
          rootCauseCategory: "timing race",
          diagnosisSummary: "Unawaited timer.",
          fixStrategy: "Await completion.",
          branchName: "flakeclinic/cure-a",
          commitSha: "b".repeat(40),
          diff: "--- a/x\n+++ b/x\n@@ -1 +1 @@\n-a\n+b",
          sonarPreGatePassed: true,
          costUsd: 0.042
        }
      ]
    }
  });
  assert.equal(shift.isServer, true);
  assert.equal(shift.fixes, 1);
  assert.equal(shift.executiveSummary, "1 of 1 flaky test cured.");
  assert.equal(shift.tests[0].proof[0], 50);
  assert.match(shift.tests[0].diff, /^\-\-\-/);
});

test("deriveClinicSnapshot tracks live agent handoffs and weather/time helpers resolve deterministically", () => {
  const snap1 = deriveClinicSnapshot([
    { seq: 1, stage: "hunt", testFile: "test/a.test.mjs", iteration: 4, passed: 2, total: 20, ok: false },
    { seq: 2, stage: "diagnose", testFile: "test/a.test.mjs", passed: 2, total: 20 }
  ], { status: "running" });
  assert.equal(AGENT_DEFS.length, 5);
  assert.equal(snap1.activeAgent, "diagnostician");
  assert.equal(snap1.handoff.from, "scout");
  assert.equal(snap1.handoff.to, "diagnostician");

  const snap2 = deriveClinicSnapshot([
    { seq: 1, stage: "hunt", testFile: "test/a.test.mjs", iteration: 4, passed: 2, total: 20, ok: false },
    { seq: 2, stage: "diagnose", testFile: "test/a.test.mjs", passed: 2, total: 20 },
    { seq: 3, stage: "cure", testFile: "test/a.test.mjs", summary: "Fix race" },
    { seq: 4, stage: "proof", testFile: "test/a.test.mjs", iteration: 50, passed: 50, total: 50, ok: true },
    { seq: 5, stage: "result", testFile: "test/a.test.mjs", status: "READY_FOR_APPROVAL" },
    { seq: 6, stage: "completed" }
  ], { status: "completed" });
  assert.equal(snap2.activeAgent, "officer");
  assert.equal(snap2.sonarStatus, "ok");

  assert.equal(resolveTimeOfDay("auto", new Date("2026-12-18T10:00:00")), "day");
  assert.equal(resolveTimeOfDay("auto", new Date("2026-12-18T18:00:00")), "dusk");
  assert.equal(resolveTimeOfDay("auto", new Date("2026-12-18T23:30:00")), "night");
  assert.equal(mapWeatherCondition({ weather_code: 63, wind_speed_10m: 5 }), "rain");
  assert.equal(mapWeatherCondition({ weather_code: 0, wind_speed_10m: 22 }), "breeze");
  assert.equal(mapWeatherCondition({ weather_code: 0, wind_speed_10m: 6 }), "clear");
});
