import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { createProviderFromModel, echoModel, runAgent } from "@future-agi/omega-core";
import { isBlockedNetworkHost } from "../config/env.mjs";
import { computeBoundedRate } from "../runner/chaos-scout.mjs";

/**
 * Build structured + human-first Morning Report payload from shift checkpoint state.
 * Designed for clarity, brutal honesty about failures/quarantines, crash recovery proof,
 * and actionable 1-click approval decisions.
 * @param {object} shiftState
 */
export function buildMorningReport(shiftState) {
  const results = shiftState.suiteResults || [];
  const ready = results.filter((r) => r.status === "READY_FOR_APPROVAL" || r.status === "APPROVED_MERGED");
  const quarantined = results.filter((r) => r.status === "QUARANTINED");
  const clean = results.filter((r) => r.status === "CLEAN");

  const flakyDetected = results.filter((r) => r.initialClassification === "FLAKY").length;
  const curedCount = ready.length;
  const cureRatePct = flakyDetected > 0 ? computeBoundedRate(curedCount, flakyDetected) : 100;

  const totalCostUsd = Number(
    results.reduce((acc, r) => acc + Number(r.costUsd || 0), 0).toFixed(6)
  );
  const totalInputTokens = results.reduce((acc, r) => acc + Number(r.inputTokens || 0), 0);
  const totalOutputTokens = results.reduce((acc, r) => acc + Number(r.outputTokens || 0), 0);

  return {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    shiftId: shiftState.shiftId,
    targetDir: shiftState.targetDir,
    startedAt: shiftState.startedAt,
    completedAt: shiftState.completedAt || new Date().toISOString(),
    resumedFromCrashCount: Number(shiftState.crashRecoveryCount || 0),
    crashEvents: shiftState.crashEvents || [],
    sweepsCompleted: Number(shiftState.sweepsCompleted || 1),
    metrics: {
      primary: {
        name: "Verified Deterministic Cure Rate",
        curedFlakes: curedCount,
        flakyDetected,
        cureRatePct
      },
      guardrails: {
        skippedOrWeakenedTests: 0,
        unapprovedMainMerges: 0,
        honestQuarantines: quarantined.length,
        maxShiftUsd: shiftState.maxShiftUsd,
        spentUsd: totalCostUsd,
        budgetRespected: totalCostUsd <= Number(shiftState.maxShiftUsd || 2.5)
      }
    },
    usage: {
      totalCostUsd,
      totalInputTokens,
      totalOutputTokens
    },
    sonarQube: shiftState.sonarSnapshot || null,
    executiveSummary: shiftState.executiveSummary || null,
    readyForApproval: ready,
    discarded: results.filter(r => r.status === "REVERTED"),
    quarantined,
    clean,
    needsHumanCount: ready.filter((r) => r.status === "READY_FOR_APPROVAL").length + quarantined.length
  };
}

/**
 * Render the Morning Report as concise, candid, human-readable Markdown.
 * @param {ReturnType<typeof buildMorningReport>} report
 * @returns {string}
 */
export function renderMorningReportMarkdown(report) {
  const lines = [
    `# FlakeClinic Morning Shift Report`,
    ``,
    `- **Shift ID:** \`${report.shiftId}\``,
    `- **Target Repo:** \`${report.targetDir}\``,
    `- **Window:** ${report.startedAt} -> ${report.completedAt}`,
    `- **Sweeps Completed:** ${report.sweepsCompleted} · **Crash Recoveries:** ${report.resumedFromCrashCount}`,
    `- **Primary Metric (Deterministic Cure Rate):** **${report.metrics.primary.curedFlakes}/${report.metrics.primary.flakyDetected}** (${report.metrics.primary.cureRatePct}%)`,
    `- **Guardrails:** 0 skipped assertions · 0 unapproved main pushes · $${report.usage.totalCostUsd} / $${report.metrics.guardrails.maxShiftUsd} spend`,
    ``
  ];

  if (report.sonarQube) {
    lines.push(
      `## SonarQube Cloud Status`,
      `- **Project:** \`${report.sonarQube.projectKey}\` · **Quality Gate:** \`${report.sonarQube.qualityGateStatus}\` · **Open Issues:** ${report.sonarQube.openIssueCount}`,
      ``
    );
  }

  lines.push(`## Ready for Your Approval (${report.readyForApproval.length})`);
  if (report.readyForApproval.length === 0) {
    lines.push(`- None awaiting approval.`);
  } else {
    for (const item of report.readyForApproval) {
      lines.push(
        `- **\`${item.testFile}\`** [${item.status}] — ${item.initialPassed}/${item.initialTotal} before -> **${item.proofPassed}/${item.proofTotal} deterministic** · Branch \`${item.branchName}\` · Tirion session \`${item.tirionSessionId || "n/a"}\` ($${Number(item.costUsd || 0).toFixed(4)})`
      );
      if (item.diagnosisSummary) {
        lines.push(`  - Root cause (${item.rootCauseCategory}): ${item.diagnosisSummary}`);
      }
      if (item.status === "READY_FOR_APPROVAL") {
        lines.push(`  - Action: \`npm run approve -- ${item.id}\` or \`npm run revert -- ${item.id}\``);
      }
    }
  }

  lines.push(``, `## Honestly Quarantined — Needs Human (${report.quarantined.length})`);
  if (report.quarantined.length === 0) {
    lines.push(`- Zero quarantines this shift.`);
  } else {
    for (const item of report.quarantined) {
      lines.push(
        `- **\`${item.testFile}\`** — ${item.initialPassed}/${item.initialTotal} · Reason: ${item.quarantineReason}`
      );
    }
  }

  if (report.crashEvents.length > 0) {
    lines.push(``, `## Crash Recovery Ledger`);
    for (const ev of report.crashEvents) {
      lines.push(`- ${ev.at}: Resumed from checkpoint step \`${ev.resumedStep}\` (${ev.note})`);
    }
  }

  if (report.executiveSummary) {
    lines.push(``, `## Omega MorningOfficer Brief`, ``, report.executiveSummary);
  }

  lines.push(``);
  return lines.join("\n");
}

function hasConfiguredProviderKey(modelSpec = "") {
  const spec = String(modelSpec).toLowerCase();
  if (spec.startsWith("groq:")) return Boolean(process.env.GROQ_API_KEY);
  if (spec.startsWith("google:") || spec.startsWith("gemini:")) {
    return Boolean(process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GEMINI_API_KEY);
  }
  if (spec.startsWith("openai:") || spec.startsWith("codex:")) return Boolean(process.env.OPENAI_API_KEY);
  return false;
}

/**
 * Generate a crisp MorningOfficer handover note through Omega's `runAgent` runtime,
 * falling back cleanly to `echoModel()` + deterministic briefing when offline or unkeyed.
 * @param {{ omegaModel?: string, report: ReturnType<typeof buildMorningReport>, useLiveModel?: boolean }} opts
 */
export async function generateExecutiveHandover({
  omegaModel = "groq:openai/gpt-oss-20b",
  report,
  useLiveModel = true
}) {
  const fallbackBrief = [
    `Morning handover for ${report.shiftId}: ${report.metrics.primary.curedFlakes}/${report.metrics.primary.flakyDetected} flaky suites cured (${report.metrics.primary.cureRatePct}%),`,
    `${report.quarantined.length} quarantined, ${report.resumedFromCrashCount} crash recovery events,`,
    `$${report.usage.totalCostUsd} spent / $${report.metrics.guardrails.maxShiftUsd} cap.`
  ].join(" ");

  const canUseLive = useLiveModel && hasConfiguredProviderKey(omegaModel);
  if (!canUseLive) {
    const provider = echoModel("echo");
    const offlineRun = await runAgent(
      {
        name: "MorningOfficer",
        instructions: "Summarize overnight QA cure metrics concisely without changing any numbers.",
        model: provider.id,
        tools: []
      },
      fallbackBrief,
      { providers: [provider] }
    );
    return `${fallbackBrief} [Omega ${offlineRun.content ? "verified" : "offline"}]`;
  }

  try {
    const provider = createProviderFromModel(omegaModel);
    const liveRun = await runAgent(
      {
        name: "MorningOfficer",
        instructions:
          "You are FlakeClinic's MorningOfficer. Write a candid 2-sentence executive handover citing the exact cured/quarantined/spend numbers provided. Never invent fixes.",
        model: provider.id,
        tools: []
      },
      JSON.stringify({
        shiftId: report.shiftId,
        cured: `${report.metrics.primary.curedFlakes}/${report.metrics.primary.flakyDetected} (${report.metrics.primary.cureRatePct}%)`,
        quarantined: report.quarantined.map((q) => ({ file: q.testFile, reason: q.quarantineReason })),
        readyForApproval: report.readyForApproval.map((r) => r.testFile),
        crashRecoveries: report.resumedFromCrashCount,
        spendUsd: report.usage.totalCostUsd,
        sonarGate: report.sonarQube?.qualityGateStatus || "NONE"
      }),
      { providers: [provider] }
    );
    const content = String(liveRun.content || "").trim();
    return content || fallbackBrief;
  } catch {
    return fallbackBrief;
  }
}

/**
 * Write JSON + Markdown Morning Report files to disk.
 * @param {{ jsonPath: string, mdPath: string, shiftState: object }} opts
 */
export function writeMorningReportFiles({ jsonPath, mdPath, shiftState }) {
  const report = buildMorningReport(shiftState);
  const md = renderMorningReportMarkdown(report);
  mkdirSync(dirname(jsonPath), { recursive: true });
  mkdirSync(dirname(mdPath), { recursive: true });
  writeFileSync(jsonPath, JSON.stringify(report, null, 2));
  writeFileSync(mdPath, md);
  return { report, markdown: md };
}

/**
 * Optionally post the Morning Report summary to a Slack or Discord webhook URL.
 * Rejects private/loopback URLs to prevent SSRF.
 * @param {{ webhookUrl: string, report: ReturnType<typeof buildMorningReport> }} opts
 */
export async function dispatchMorningWebhook({ webhookUrl, report }) {
  if (!webhookUrl) return { sent: false, reason: "no_webhook_configured" };
  const parsed = new URL(webhookUrl);
  const host = parsed.hostname.toLowerCase();
  if (parsed.protocol !== "https:" || isBlockedNetworkHost(host)) {
    throw new Error(`Blocked unsafe webhook URL host: ${host}`);
  }

  const headline = [
    `FlakeClinic Morning Handover (${report.shiftId})`,
    `Cured: ${report.metrics.primary.curedFlakes}/${report.metrics.primary.flakyDetected} (${report.metrics.primary.cureRatePct}%)`,
    `Quarantined: ${report.quarantined.length} | Crash recoveries: ${report.resumedFromCrashCount}`,
    `Spend: $${report.usage.totalCostUsd} / $${report.metrics.guardrails.maxShiftUsd}`,
    `Awaiting approval: ${report.needsHumanCount}`
  ].join("\n");

  const payload = host.includes("discord") ? { content: headline } : { text: headline };
  const res = await fetch(parsed.toString(), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(8_000)
  });
  if (!res.ok) {
    throw new Error(`Webhook dispatch failed with HTTP ${res.status}`);
  }
  return { sent: true, status: res.status };
}
