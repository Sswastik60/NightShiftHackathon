import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  approveAndMergeCandidate,
  commitCandidatePatch,
  ensureCureWorktree,
  getCandidateDiff,
  prepareTargetRepository,
  revertCandidate
} from "../src/integrations/worktree-manager.mjs";
import { buildMorningReport, dispatchMorningWebhook, renderMorningReportMarkdown } from "../src/report/morning-report.mjs";

test("worktree lifecycle keeps main untouched until explicit human approve", () => {
  const root = mkdtempSync(join(tmpdir(), "fc-wt-"));
  const tpl = join(root, "template");
  const sandbox = join(root, "work");
  try {
    mkdirSync(join(tpl, "src"), { recursive: true });
    writeFileSync(join(tpl, "src", "math.mjs"), "export const val = 1;\n");

    const repoDir = prepareTargetRepository({ sourceDir: tpl, sandboxDir: sandbox, fresh: true });
    const wt = ensureCureWorktree({ repoDir, suiteFile: "test/math.test.mjs" });

    writeFileSync(join(wt.worktreeDir, "src", "math.mjs"), "export const val = 42;\n");
    const diff = getCandidateDiff(wt.worktreeDir);
    assert.match(diff, /\+export const val = 42;/);
    commitCandidatePatch({ worktreeDir: wt.worktreeDir, message: "fix: set val to 42" });

    // Main remains untouched prior to human approval
    const norm = (p) => readFileSync(p, "utf8").replaceAll("\r\n", "\n");
    assert.equal(norm(join(repoDir, "src", "math.mjs")), "export const val = 1;\n");

    const merged = approveAndMergeCandidate({
      repoDir,
      branchName: wt.branchName,
      worktreeDir: wt.worktreeDir
    });
    assert.equal(merged.merged, true);
    assert.equal(norm(join(repoDir, "src", "math.mjs")), "export const val = 42;\n");

    // Verify revert cleans up a second candidate branch without affecting main
    const wt2 = ensureCureWorktree({ repoDir, suiteFile: "test/other.test.mjs" });
    writeFileSync(join(wt2.worktreeDir, "src", "math.mjs"), "export const val = 999;\n");
    revertCandidate({ repoDir, branchName: wt2.branchName, worktreeDir: wt2.worktreeDir });
    assert.equal(existsSync(wt2.worktreeDir), false);
    assert.equal(norm(join(repoDir, "src", "math.mjs")), "export const val = 42;\n");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("buildMorningReport tracks primary cure rate, honest quarantines, and crash recoveries", () => {
  const report = buildMorningReport({
    shiftId: "shift-demo",
    targetDir: "/tmp/repo",
    startedAt: "2026-12-18T00:00:00.000Z",
    completedAt: "2026-12-18T06:05:00.000Z",
    maxShiftUsd: 2.5,
    crashRecoveryCount: 1,
    crashEvents: [{ at: "2026-12-18T03:12:00.000Z", resumedStep: "apply_surgery", note: "Resumed mid-fix" }],
    sweepsCompleted: 4,
    suiteResults: [
      {
        id: "test-batch-order-test-mjs",
        testFile: "test/batch-order.test.mjs",
        status: "READY_FOR_APPROVAL",
        initialClassification: "FLAKY",
        initialPassed: 3,
        initialTotal: 20,
        proofPassed: 50,
        proofTotal: 50,
        branchName: "flakeclinic/cure-test-batch-order-test-mjs",
        rootCauseCategory: "order-dependency",
        diagnosisSummary: "Preserve array order via Promise.all",
        costUsd: 0.02,
        inputTokens: 12000,
        outputTokens: 300
      },
      {
        id: "test-invoice-tax-test-mjs",
        testFile: "test/invoice-tax.test.mjs",
        status: "QUARANTINED",
        initialClassification: "DETERMINISTIC_FAIL",
        initialPassed: 0,
        initialTotal: 20,
        quarantineReason: "Deterministic 0/20 product bug"
      }
    ]
  });

  assert.equal(report.metrics.primary.curedFlakes, 1);
  assert.equal(report.metrics.primary.cureRatePct, 100);
  assert.equal(report.metrics.guardrails.honestQuarantines, 1);
  assert.equal(report.metrics.guardrails.budgetRespected, true);
  assert.equal(report.needsHumanCount, 2);

  const md = renderMorningReportMarkdown(report);
  assert.match(md, /50\/50 deterministic/);
  assert.match(md, /Honestly Quarantined/);
  assert.match(md, /Crash Recovery Ledger/);
});

test("dispatchMorningWebhook validates HTTPS public hooks and skips when unset", async () => {
  const report = buildMorningReport({ shiftId: "s1", targetDir: "/tmp/x", startedAt: "2026-01-01T00:00:00Z" });
  const unset = await dispatchMorningWebhook({ webhookUrl: "", report });
  assert.equal(unset.sent, false);
  await assert.rejects(() => dispatchMorningWebhook({ webhookUrl: "http://127.0.0.1:9000/hook", report }), /Blocked unsafe/);
});
