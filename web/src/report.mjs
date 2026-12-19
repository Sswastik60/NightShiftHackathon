export const outcomes = {
  READY_FOR_APPROVAL: { label: "Ready for review", tone: "green" },
  APPROVED_MERGED: { label: "Merged", tone: "green" },
  REVERTED: { label: "Discarded", tone: "slate" },
  QUARANTINED: { label: "Quarantined", tone: "amber" },
  CLEAN: { label: "Clean", tone: "blue" },
};

export function verified(test) {
  return test.status === "READY_FOR_APPROVAL" || test.status === "APPROVED_MERGED";
}

const isCount = value => Number.isSafeInteger(value) && value >= 0;
const validScore = (passed, total) => isCount(passed) && isCount(total) && total > 0 && passed <= total;
const note = value => typeof value === "string" ? value.trim() : "";

function suiteDisplayName(file) {
  return String(file || "")
    .split(/[\\/]/)
    .pop()
    .replace(/\.(test|spec)\.[cm]?[jt]sx?$/i, "")
    .replace(/\.py$/i, "");
}

function readTest(test, allowed) {
  if (!allowed.includes(test?.status) || !note(test.testFile) ||
      !validScore(test.initialPassed, test.initialTotal) ||
      (test.status === "CLEAN") !== (test.initialPassed === test.initialTotal) ||
      (verified(test) && (test.initialPassed === 0 || !validScore(test.proofPassed, test.proofTotal) ||
        test.proofPassed !== test.proofTotal))) {
    throw new Error("This report contains an invalid test result.");
  }

  // The engine also fills proofTotal for quarantines and clean tests. It is
  // the intended run count, not evidence that those reruns ever took place.
  return {
    id: test.id || test.testFile,
    file: test.testFile,
    name: suiteDisplayName(test.testFile),
    status: test.status,
    initial: [test.initialPassed, test.initialTotal],
    proof: verified(test) ? [test.proofPassed, test.proofTotal] : null,
    diagnosis: note(test.diagnosisSummary),
    reason: note(test.quarantineReason),
    category: note(test.rootCauseCategory),
    strategy: note(test.fixStrategy),
    branch: note(test.branchName),
    commit: note(test.commitSha),
    diff: note(test.diff),
    sonarPassed: test.sonarPreGatePassed === true,
    cost: Number.isFinite(test.costUsd) ? test.costUsd : null,
  };
}

export function readReport(data) {
  if (data?.schemaVersion !== 1 || !Array.isArray(data.readyForApproval) ||
      !Array.isArray(data.quarantined) || !Array.isArray(data.clean) ||
      !Number.isFinite(Date.parse(note(data.completedAt)))) {
    throw new Error("Choose a FlakeClinic morning-report.json file (version 1).");
  }
  const tests = [
    ...data.readyForApproval.map(test => readTest(test, ["READY_FOR_APPROVAL", "APPROVED_MERGED"])),
    ...data.quarantined.map(test => readTest(test, ["QUARANTINED"])),
    ...data.clean.map(test => readTest(test, ["CLEAN"])),
  ];
  if (tests.length === 0) throw new Error("This report has no test results to explore.");
  const spent = data.metrics?.guardrails?.spentUsd;
  return {
    tests,
    completed: new Date(data.completedAt),
    fixes: tests.filter(verified).length,
    flaky: tests.filter(({ initial: [passed, total] }) => passed > 0 && passed < total).length,
    quarantined: data.quarantined.length,
    gate: note(data.sonarQube?.qualityGateStatus),
    spent: Number.isFinite(spent) ? spent : null,
    recoveries: isCount(data.resumedFromCrashCount) ? data.resumedFromCrashCount : null,
    executiveSummary: note(data.executiveSummary),
  };
}

export function readServerShift(job) {
  const report = job?.report;
  if (!report || !Array.isArray(report.items) || report.items.length === 0) return null;
  const tests = report.items.map(item => {
    const hasProof = (verified(item) || item.status === "REVERTED") &&
      validScore(item.proofPassed, item.proofTotal) &&
      item.proofPassed === item.proofTotal;
    return {
      id: item.id,
      file: item.testFile,
      name: suiteDisplayName(item.testFile),
      status: outcomes[item.status] ? item.status : "QUARANTINED",
      initial: [item.initialPassed ?? 0, Math.max(1, item.initialTotal ?? 1)],
      proof: hasProof ? [item.proofPassed, item.proofTotal] : null,
      diagnosis: note(item.diagnosisSummary),
      reason: note(item.quarantineReason),
      category: note(item.rootCauseCategory),
      strategy: note(item.fixStrategy),
      sampleError: note(item.sampleError),
      avgMs: Number.isFinite(item.avgMs) ? item.avgMs : null,
      branch: note(item.branchName),
      commit: note(item.commitSha),
      diff: note(item.diff),
      sonarPassed: item.sonarPreGatePassed === true,
      cost: Number.isFinite(item.costUsd) ? item.costUsd : null,
      publication: item.publication || null,
      gate: item.gate || null,
      mergeCommit: note(item.mergeCommit),
    };
  });
  return {
    isServer: true,
    shiftId: job.id,
    repo: job.repo,
    branch: job.branch,
    demo: Boolean(job.demo),
    canWrite: Boolean(job.canWrite),
    tests,
    completed: new Date(report.completedAt || job.finished || Date.now()),
    fixes: tests.filter(verified).length,
    flaky: tests.filter(({ initial: [passed, total] }) => passed > 0 && passed < total).length,
    quarantined: tests.filter(t => t.status === "QUARANTINED").length,
    gate: note(report.sonarQube?.qualityGateStatus),
    spent: Number.isFinite(report.usage?.totalCostUsd) ? report.usage.totalCostUsd : null,
    budget: Number.isFinite(report.budget) ? report.budget : null,
    recoveries: isCount(report.recoveries) ? report.recoveries : 0,
    sweeps: isCount(report.sweeps) ? report.sweeps : 1,
    executiveSummary: note(report.executiveSummary),
  };
}

export function headline(report) {
  if (report.fixes === 1) return ["We fixed a flaky test overnight.", "Can you spot it?"];
  if (report.fixes > 1) return ["We fixed flaky tests overnight.", "Can you find them?"];
  if (report.quarantined) return ["Some tests need a closer look.", "What went wrong?"];
  return ["Every test passed this time.", "How did they do?"];
}
