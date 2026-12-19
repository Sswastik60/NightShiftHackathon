import { AGENT_DEFS } from "./pixelClinic.js";

const AGENT_EXTRAS = {
  scout: {
    index: "01",
    discipline: "STRESS RUNNER",
    shortName: "Chaos Scout",
    tagline: "Reproduces intermittent test failures inside an isolated Docker worker with randomized execution order.",
    prism: ["#78f3ea", "#ffd18a", "#c8b6ff"],
    dot: "#6ef2e6",
    engine: "Docker Worker",
    roleSummary: "Runs randomized N× stress sweeps with --network=none and zero host secrets."
  },
  diagnostician: {
    index: "02",
    discipline: "ROOT-CAUSE TRACE",
    shortName: "Diagnostician",
    tagline: "Separates real race conditions and timing drift from deterministic 0/N product bugs using strict schema output.",
    prism: ["#ffd37a", "#8fe9ff", "#f3a8d4"],
    dot: "#f7b955",
    engine: "Tirion Read",
    roleSummary: "Inspects stack traces and AST structure before any patch is allowed to run."
  },
  surgeon: {
    index: "03",
    discipline: "WORKTREE PATCH",
    shortName: "Surgeon",
    tagline: "Crafts minimal root-cause patches inside isolated git worktree branches so main stays untouched overnight.",
    prism: ["#6cf0b8", "#7bdcff", "#d3f792"],
    dot: "#4ce6a6",
    engine: "Git Worktree",
    roleSummary: "Edits only targeted lines on flakeclinic/cure-* branches with exact single-match guards."
  },
  verifier: {
    index: "04",
    discipline: "PROOF GATE",
    shortName: "Dual Verifier",
    tagline: "Blocks .skip hacks, weakened assertions, and static smells before running the full determinism proof.",
    prism: ["#7ec7ff", "#a9f5d0", "#e6b8ff"],
    dot: "#6cb8ff",
    engine: "AST + Sonar",
    roleSummary: "Gates every patch on AST assertion integrity, SonarJS rules, and 50/50 reruns."
  },
  officer: {
    index: "05",
    discipline: "SHIFT HANDOVER",
    shortName: "Morning Officer",
    tagline: "Packages verified fixes, honest quarantines, crash recoveries, and spend totals into a calm Morning Report.",
    prism: ["#f5f7fb", "#8ee9e2", "#ffd596"],
    dot: "#e8edf5",
    engine: "Omega Ledger",
    roleSummary: "Compiles the morning brief and surfaces one-click PR, merge, or discard controls."
  }
};

export const GLASS_AGENTS = AGENT_DEFS.map(def => ({
  ...def,
  ...AGENT_EXTRAS[def.id]
}));

export function getAgentStatus(agentId, snapshot, job) {
  const status = job?.status || "idle";
  const logs = snapshot?.logs?.[agentId] || [];
  const isActive = snapshot?.activeAgent === agentId && ["running", "queued"].includes(status);
  if (isActive) return { key: "active", label: "ACTIVE" };
  if (status === "scheduled") return { key: "scheduled", label: "SCHEDULED" };
  if (status === "completed" && (logs.length > 0 || agentId === "officer")) {
    return { key: "done", label: "DONE" };
  }
  if (status === "failed" && snapshot?.activeAgent === agentId) {
    return { key: "failed", label: "STOPPED" };
  }
  if (logs.length > 0) return { key: "done", label: "LOGGED" };
  return { key: "standby", label: "STANDBY" };
}

export function getAgentReadout(agent, snapshot, job) {
  const bubble = snapshot?.bubbles?.[agent.id];
  const logs = snapshot?.logs?.[agent.id] || [];
  const suites = snapshot?.suites || [];
  const latest = logs[logs.length - 1] || null;

  if (agent.id === "scout") {
    const flakyCount = suites.filter(s => s.initial && s.initial[0] > 0 && s.initial[0] < s.initial[1]).length;
    if (latest?.stage === "hunt") {
      return `${latest.passed}/${latest.iteration} passed across ${latest.total} runs on ${latest.testFile?.split(/[\\/]/).pop() || "suite"}.`;
    }
    if (latest?.stage === "scout") {
      return `Found ${latest.flaky} flaky, ${latest.broken} deterministic broken, and ${latest.clean} clean suites.`;
    }
    if (flakyCount > 0) return `${flakyCount} flaky suite${flakyCount === 1 ? "" : "s"} handed off for root-cause trace.`;
  }

  if (agent.id === "diagnostician" && latest) {
    const name = latest.testFile?.split(/[\\/]/).pop() || "suite";
    return latest.passed === 0
      ? `Flagged ${name} as a deterministic 0/${latest.total} product bug — quarantined at zero patch spend.`
      : `Tracing non-deterministic failure pattern inside ${name} (${latest.passed}/${latest.total} passed).`;
  }

  if (agent.id === "surgeon" && latest) {
    const name = latest.testFile?.split(/[\\/]/).pop() || "suite";
    return latest.summary
      ? `${latest.summary} inside isolated worktree branch for ${name}.`
      : `Patching ${name} inside an isolated git worktree branch without touching main.`;
  }

  if (agent.id === "verifier") {
    if (snapshot?.proofCounter) {
      return `Determinism proof ${snapshot.proofCounter.passed}/${snapshot.proofCounter.total} on ${snapshot.proofCounter.name} · SonarJS ${snapshot.sonarStatus === "ok" ? "passed" : "checking"}.`;
    }
    if (latest?.stage === "verify") {
      return `Running AST assertion guard and local SonarJS pre-gate before determinism proof.`;
    }
  }

  if (agent.id === "officer") {
    if (job?.status === "completed") {
      return "Shift complete. Morning Report ready for one-click PR creation, merge, or discard.";
    }
    if (latest?.stage === "report") {
      return `Compiling Morning Report across ${latest.suites ?? suites.length} test suites.`;
    }
  }

  if (bubble?.text && !["Coffee break", "Standing by"].includes(bubble.text)) {
    return `${bubble.text} — ${agent.tagline}`;
  }
  return agent.tagline;
}

export function getAgentMetric(agentId, snapshot, report) {
  const suites = snapshot?.suites || [];
  const logs = snapshot?.logs?.[agentId] || [];
  if (agentId === "scout") {
    const lastHunt = [...logs].reverse().find(e => e.stage === "hunt" || e.stage === "scout");
    if (lastHunt?.stage === "hunt") return `${lastHunt.iteration}/${lastHunt.total} runs`;
    if (lastHunt?.stage === "scout") return `${lastHunt.flaky} flaky`;
    if (report?.flaky != null && suites.length === 0) return `${report.flaky} flaky`;
    return `${logs.length} events`;
  }
  if (agentId === "diagnostician") {
    const diagCount = logs.filter(e => e.stage === "diagnose").length;
    if (diagCount > 0) return `${diagCount} traced`;
    return report?.quarantined != null && suites.length === 0 ? `${report.quarantined} triaged` : `${logs.length} events`;
  }
  if (agentId === "surgeon") {
    const patchCount = logs.filter(e => e.stage === "cure").length;
    if (patchCount > 0) return `${patchCount} patched`;
    return report?.fixes != null && suites.length === 0 ? `${report.fixes} cured` : `${logs.length} events`;
  }
  if (agentId === "verifier") {
    if (snapshot?.proofCounter) return `${snapshot.proofCounter.passed}/${snapshot.proofCounter.total}`;
    if (snapshot?.sonarStatus === "ok") return "GATE OK";
    return report?.gate ? `GATE ${report.gate}` : `${logs.length} events`;
  }
  if (agentId === "officer") {
    if (report?.flaky > 0) return `${report.fixes}/${report.flaky} cured`;
    if (snapshot?.status === "completed") return "READY";
    return `${logs.length} events`;
  }
  return `${logs.length} events`;
}
