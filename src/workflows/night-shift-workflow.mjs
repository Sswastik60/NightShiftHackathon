import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import {
  AgentWorkflowRunner,
  FileWorkflowRunStore,
  OmegaRuntime,
  ProviderRegistry,
  ToolRegistry,
  defineWorkflow,
  echoModel,
  inputStep,
  outputStep,
  tool,
  toolStep
} from "@future-agi/omega-core";
import { inspectCandidateDiff } from "../guards/ast-diff-guard.mjs";
import { fetchSonarCloudSnapshot, runLocalSonarPreGate } from "../integrations/sonarqube-client.mjs";
import { TirionSupervisorAdapter, parseDiagnosisJson } from "../integrations/tirion-adapter.mjs";
import {
  approveAndMergeCandidate,
  commitCandidatePatch,
  ensureCureWorktree,
  getCandidateDiff,
  prepareTargetRepository,
  revertCandidate,
  slugifySuite
} from "../integrations/worktree-manager.mjs";
import { scoutRepository, verifyDeterminism } from "../runner/chaos-scout.mjs";
import {
  buildMorningReport,
  dispatchMorningWebhook,
  generateExecutiveHandover,
  writeMorningReportFiles
} from "../report/morning-report.mjs";

function writeJsonAtomic(filePath, data) {
  mkdirSync(join(filePath, ".."), { recursive: true });
  const tmp = `${filePath}.tmp`;
  writeFileSync(tmp, JSON.stringify(data, null, 2));
  renameSync(tmp, filePath);
}

function readJsonSafe(filePath, fallback = null) {
  if (!existsSync(filePath)) return fallback;
  try {
    return JSON.parse(readFileSync(filePath, "utf8"));
  } catch {
    return fallback;
  }
}

export function appendShiftLog(logPath, stage, message) {
  mkdirSync(join(logPath, ".."), { recursive: true });
  const line = `[${new Date().toISOString()}] ${stage.padEnd(18)} ${message}\n`;
  appendFileSync(logPath, line, "utf8");
}

async function getSonarSnapshot(config) {
  if (config.skipProjectSnapshot) return null;
  return fetchSonarCloudSnapshot({
    hostUrl: config.sonarHostUrl, projectKey: config.sonarProjectKey, token: config.sonarToken
  });
}

function buildCandidateWorkflow({ suiteSlug, tools, model }) {
  return defineWorkflow({
    id: `flakeclinic-${suiteSlug}`,
    name: `FlakeClinic Candidate Cure (${suiteSlug})`,
    steps: [
      inputStep(),
      toolStep("diagnose_draft", "diagnose_draft", {
        arguments: { suite: "{{input}}" }
      }),
      toolStep("apply_surgery", "apply_surgery", {
        arguments: {
          suite: "{{input}}",
          diagnosis: "{{nodes.diagnose_draft.content}}"
        }
      }),
      toolStep("dual_verify", "dual_verify", {
        arguments: {
          suite: "{{input}}",
          diagnosis: "{{nodes.diagnose_draft.content}}",
          surgery: "{{nodes.apply_surgery.content}}"
        }
      }),
      outputStep("final", { inputFrom: "nodes.dual_verify.content" })
    ]
  }).workflow;
}

function createCandidateTools({
  repoDir,
  stateDir,
  logPath,
  config,
  adapter,
  shiftState,
  customInvoker = null,
  hangOnStep = null
}) {
  const persistShiftState = () => writeJsonAtomic(join(stateDir, "shift-state.json"), shiftState);

  const diagnoseTool = tool({
    name: "diagnose_draft",
    description: "Analyze a failing/flaky suite with headless Tirion and produce a DRAFT cure plan.",
    inputSchema: {
      suite: { type: "object" }
    },
    execute: async ({ suite }) => {
      config.signal?.throwIfAborted();
      config.progress?.("diagnose", { testFile: suite.testFile, passed: suite.passed, total: suite.total });
      if (hangOnStep === "diagnose_draft") {
        appendShiftLog(logPath, "HANG_INJECTED", `Simulating stall inside diagnose_draft for ${suite.testFile}`);
        await new Promise(() => {
          setInterval(() => {}, 1_000);
        });
      }

      if (suite.classification === "DETERMINISTIC_FAIL") {
        const reason = `Deterministic 0/${suite.total} failure. Check the failure trace and environment before changing the code.`;
        appendShiftLog(logPath, "QUARANTINE", `${suite.testFile} (${reason})`);
        return {
          quarantined: true,
          quarantineReason: reason,
          rootCauseCategory: "deterministic-app-bug",
          summary: reason,
          targetFiles: [suite.testFile],
          fixStrategy: "Human engineering review required.",
          costUsd: 0,
          inputTokens: 0,
          outputTokens: 0,
          tirionSessionId: null
        };
      }

      if (shiftState.spentUsd >= config.maxShiftUsd) {
        const reason = `Shift spend budget ($${config.maxShiftUsd}) reached before diagnosing ${suite.testFile}.`;
        appendShiftLog(logPath, "BUDGET_GUARD", reason);
        return {
          quarantined: true,
          quarantineReason: reason,
          rootCauseCategory: "budget-cap",
          summary: reason,
          targetFiles: [suite.testFile],
          fixStrategy: "Increase FLAKECLINIC_MAX_SHIFT_USD to resume.",
          costUsd: 0,
          inputTokens: 0,
          outputTokens: 0,
          tirionSessionId: null
        };
      }

      appendShiftLog(logPath, "DIAGNOSE_START", `${suite.testFile} (${suite.passed}/${suite.total} passed)`);
      const prompt = [
        `You are FlakeClinic's Diagnostician running inside Omega.`,
        `Flaky test file: ${suite.testFile}`,
        `Observed stress score: ${suite.passed}/${suite.total} (${suite.passRatePct}% intermittent pass rate).`,
        `Sample failure output:\n${suite.sampleError || "(no stderr captured)"}`,
        `Inspect ${suite.testFile} and the module(s) under src/ that it imports.`,
        `Diagnose the non-deterministic root cause (timing race, shared state, port collision, async ordering, or unawaited flush). Include BOTH ${suite.testFile} and the imported source module(s) in targetFiles.`,
        `Set safeToAutoFix=true if it can be cured cleanly without altering business domain rules or using .skip/sleep hacks (even if the fix touches src/ or test/). Set isDeterministicAppBug=true and safeToAutoFix=false ONLY if fixing it requires guessing missing product specs.`,
        `Reply ONLY with JSON matching keys: rootCauseCategory, summary, targetFiles, fixStrategy, isDeterministicAppBug, safeToAutoFix.`
      ].join("\n\n");

      const runResult = customInvoker
        ? await customInvoker({ role: "diagnose", workDir: repoDir, suite, taskPrompt: prompt, adapter })
        : await adapter.invoke({ role: "diagnose", workDir: repoDir, taskPrompt: prompt, timeoutSec: 75 });

      const costUsd = Number(runResult.usage?.costUsd || 0);
      shiftState.spentUsd = Number((shiftState.spentUsd + costUsd).toFixed(6));
      persistShiftState();

      if (!runResult.ok) {
        const reason = `Tirion diagnosis failed: ${runResult.error || "unknown error"}`;
        appendShiftLog(logPath, "DIAGNOSE_FAIL", `${suite.testFile}: ${reason}`);
        return {
          quarantined: true,
          quarantineReason: reason,
          rootCauseCategory: "diagnosis-error",
          summary: reason,
          targetFiles: [suite.testFile],
          fixStrategy: "",
          costUsd,
          inputTokens: runResult.usage?.inputTokens || 0,
          outputTokens: runResult.usage?.outputTokens || 0,
          tirionSessionId: runResult.tirionSessionId
        };
      }

      let parsed;
      try {
        parsed = parseDiagnosisJson(runResult.finalText);
      } catch (err) {
        const reason = `Invalid structured diagnosis output: ${err.message}`;
        appendShiftLog(logPath, "DIAGNOSE_FAIL", `${suite.testFile}: ${reason}`);
        return {
          quarantined: true,
          quarantineReason: reason,
          rootCauseCategory: "parse-error",
          summary: reason,
          targetFiles: [suite.testFile],
          fixStrategy: "",
          costUsd,
          inputTokens: runResult.usage?.inputTokens || 0,
          outputTokens: runResult.usage?.outputTokens || 0,
          tirionSessionId: runResult.tirionSessionId
        };
      }

      if (!parsed.safeToAutoFix || parsed.isDeterministicAppBug) {
        const reason = `Diagnostician flagged non-auto-fixable issue (${parsed.rootCauseCategory}): ${parsed.summary}`;
        appendShiftLog(logPath, "QUARANTINE", `${suite.testFile}: ${reason}`);
        return {
          quarantined: true,
          quarantineReason: reason,
          ...parsed,
          costUsd,
          inputTokens: runResult.usage?.inputTokens || 0,
          outputTokens: runResult.usage?.outputTokens || 0,
          tirionSessionId: runResult.tirionSessionId
        };
      }

      appendShiftLog(
        logPath,
        "DRAFT_PLAN",
        `${suite.testFile} category=${parsed.rootCauseCategory} files=${parsed.targetFiles.join(",")} tirion=${runResult.tirionSessionId}`
      );
      return {
        quarantined: false,
        ...parsed,
        costUsd,
        inputTokens: runResult.usage?.inputTokens || 0,
        outputTokens: runResult.usage?.outputTokens || 0,
        tirionSessionId: runResult.tirionSessionId
      };
    }
  });

  const surgeryTool = tool({
    name: "apply_surgery",
    description: "Run headless Tirion inside an isolated git worktree to apply the root-cause fix.",
    inputSchema: {
      suite: { type: "object" },
      diagnosis: { type: "object" }
    },
    execute: async ({ suite, diagnosis }) => {
      config.signal?.throwIfAborted();
      if (diagnosis.quarantined) {
        return { skipped: true, quarantined: true };
      }
      if (shiftState.spentUsd >= config.maxShiftUsd) {
        return { ok: false, skipped: false, error: "Spend limit reached after diagnosis." };
      }
      config.progress?.("cure", { testFile: suite.testFile, summary: diagnosis.summary });

      const slug = slugifySuite(suite.testFile);
      const { branchName, worktreeDir, reusedExisting } = ensureCureWorktree({
        repoDir,
        suiteFile: suite.testFile
      });
      const sessionMetaPath = join(stateDir, "candidates", `${slug}.tirion.json`);
      const prevSession = readJsonSafe(sessionMetaPath, null);
      const resumeSid = prevSession?.tirionSessionId || null;
      const cliResumeSid = typeof resumeSid === "string" && resumeSid.startsWith("sess_") ? resumeSid : null;

      appendShiftLog(
        logPath,
        "SURGERY_START",
        `${suite.testFile} branch=${branchName} worktreeReused=${reusedExisting}${resumeSid ? ` resumeTirion=${resumeSid}` : ""}`
      );

      if (hangOnStep === "apply_surgery") {
        writeJsonAtomic(sessionMetaPath, {
          tirionSessionId: resumeSid || `pending-tirion-${slug}`,
          worktreeReady: true,
          branchName,
          worktreeDir,
          updatedAt: new Date().toISOString()
        });
        appendShiftLog(logPath, "HANG_INJECTED", `Simulating stall inside apply_surgery for ${suite.testFile}`);
        await new Promise(() => {
          setInterval(() => {}, 1_000);
        });
      }

      const prompt = [
        `Fix the root cause of the flaky test in ${suite.testFile} inside this isolated worktree.`,
        `Diagnosis (${diagnosis.rootCauseCategory}): ${diagnosis.summary}`,
        `Suggested target files: ${(diagnosis.targetFiles || []).join(", ")}`,
        `Recommended fix strategy: ${diagnosis.fixStrategy}`,
        `Strict rules:`,
        `1. Inspect ONLY ${suite.testFile}, any local module(s) it imports (e.g. under src/), and targetFiles above; do not scan unrelated files.`,
        `2. Fix the true concurrency/timing/state/ordering/port root cause (e.g., expose/await deterministic completion or flush promises instead of setTimeout waits) — NEVER use .skip, .only, or setTimeout/sleep padding.`,
        `3. Keep or strengthen existing assertions.`,
        `4. Run \`node --test ${suite.testFile}\` to confirm it passes repeatedly before finishing.`
      ].join("\n\n");

      let runResult = customInvoker
        ? await customInvoker({
            role: "cure",
            adapter,
            workDir: worktreeDir,
            suite,
            diagnosis,
            resumeSessionId: resumeSid,
            taskPrompt: prompt
          })
        : await adapter.invoke({
            role: "cure",
            workDir: worktreeDir,
            taskPrompt: prompt,
            resumeSessionId: cliResumeSid,
            timeoutSec: 110,
            onSessionId: (sid) => {
              writeJsonAtomic(sessionMetaPath, {
                tirionSessionId: sid,
                branchName,
                worktreeDir,
                updatedAt: new Date().toISOString()
              });
            }
          });

      // Exit code 75 = Tirion transient provider drop; safe to resume once automatically.
      if (!runResult.ok && runResult.exitCode === 75 && runResult.tirionSessionId && !customInvoker) {
        appendShiftLog(logPath, "TIRION_RETRY_75", `Resuming ${runResult.tirionSessionId} after transient connection drop`);
        runResult = await adapter.invoke({
          role: "cure",
          workDir: worktreeDir,
          taskPrompt: "Continue and finish the root-cause fix and verification.",
          resumeSessionId: runResult.tirionSessionId,
          timeoutSec: 110
        });
      } else if (!runResult.ok && cliResumeSid && /no sessions named/i.test(runResult.error || "") && !customInvoker) {
        appendShiftLog(
          logPath,
          "TIRION_RESUME_FALLBACK",
          `Session ${cliResumeSid} was interrupted before disk flush; retrying fresh surgery in ${worktreeDir}`
        );
        runResult = await adapter.invoke({
          role: "cure",
          workDir: worktreeDir,
          taskPrompt: prompt,
          resumeSessionId: null,
          timeoutSec: 110,
          onSessionId: (sid) => {
            writeJsonAtomic(sessionMetaPath, {
              tirionSessionId: sid,
              branchName,
              worktreeDir,
              updatedAt: new Date().toISOString()
            });
          }
        });
      }

      const costUsd = Number(runResult.usage?.costUsd || 0);
      shiftState.spentUsd = Number((shiftState.spentUsd + costUsd).toFixed(6));
      persistShiftState();

      return {
        skipped: false,
        ok: runResult.ok,
        branchName,
        worktreeDir,
        tirionSessionId: runResult.tirionSessionId || resumeSid,
        costUsd,
        inputTokens: runResult.usage?.inputTokens || 0,
        outputTokens: runResult.usage?.outputTokens || 0,
        error: runResult.error || ""
      };
    }
  });

  const verifyTool = tool({
    name: "dual_verify",
    description: "Run AST/diff guard, N=50 determinism verification, and local SonarQube pre-gate.",
    inputSchema: {
      suite: { type: "object" },
      diagnosis: { type: "object" },
      surgery: { type: "object" }
    },
    execute: async ({ suite, diagnosis, surgery }) => {
      config.signal?.throwIfAborted();
      if (hangOnStep === "dual_verify") {
        appendShiftLog(logPath, "HANG_INJECTED", `Simulating stall inside dual_verify for ${suite.testFile}`);
        await new Promise(() => {
          setInterval(() => {}, 1_000);
        });
      }

      const totalCost = Number((Number(diagnosis.costUsd || 0) + Number(surgery.costUsd || 0)).toFixed(6));
      const totalIn = Number(diagnosis.inputTokens || 0) + Number(surgery.inputTokens || 0);
      const totalOut = Number(diagnosis.outputTokens || 0) + Number(surgery.outputTokens || 0);

      if (diagnosis.quarantined || surgery.skipped) {
        return {
          id: slugifySuite(suite.testFile),
          testFile: suite.testFile,
          status: "QUARANTINED",
          initialClassification: suite.classification,
          initialPassed: suite.passed,
          initialTotal: suite.total,
          proofPassed: 0,
          proofTotal: config.proofRuns,
          rootCauseCategory: diagnosis.rootCauseCategory,
          diagnosisSummary: diagnosis.summary,
          quarantineReason: diagnosis.quarantineReason,
          tirionSessionId: diagnosis.tirionSessionId,
          costUsd: totalCost,
          inputTokens: totalIn,
          outputTokens: totalOut
        };
      }

      const rejectWithQuarantine = (reason, proof = null) => {
        appendShiftLog(logPath, "VERIFY_REJECT", `${suite.testFile}: ${reason}`);
        if (surgery.worktreeDir) revertCandidate({
          repoDir,
          branchName: surgery.branchName,
          worktreeDir: surgery.worktreeDir
        });
        return {
          id: slugifySuite(suite.testFile),
          testFile: suite.testFile,
          status: "QUARANTINED",
          initialClassification: suite.classification,
          initialPassed: suite.passed,
          initialTotal: suite.total,
          proofPassed: proof?.passed ?? 0,
          proofExecuted: proof?.executedRuns ?? 0,
          proofTotal: config.proofRuns,
          rootCauseCategory: diagnosis.rootCauseCategory,
          diagnosisSummary: diagnosis.summary,
          quarantineReason: reason,
          tirionSessionId: surgery.tirionSessionId || diagnosis.tirionSessionId,
          costUsd: totalCost,
          inputTokens: totalIn,
          outputTokens: totalOut
        };
      };

      if (!surgery.ok) {
        return rejectWithQuarantine(`Surgeon run failed: ${surgery.error || "non-zero exit"}`);
      }

      config.progress?.("verify", { testFile: suite.testFile, total: config.proofRuns });
      const diffText = getCandidateDiff(surgery.worktreeDir);
      const diffCheck = inspectCandidateDiff(diffText);
      if (!diffCheck.allowed) {
        return rejectWithQuarantine(`AST/Diff guard blocked patch: ${diffCheck.violations.join("; ")}`);
      }

      const sonarPre = runLocalSonarPreGate({
        worktreeDir: surgery.worktreeDir,
        files: diffCheck.stats.changedFiles
      });
      if (!sonarPre.passed) {
        const msg = sonarPre.findings.map((f) => `${f.rule}@${f.file}:${f.line || 0}`).join(", ");
        return rejectWithQuarantine(`SonarQube static pre-gate failed: ${msg}`);
      }

      appendShiftLog(
        logPath,
        "PROOF_RUN",
        `Running ${config.proofRuns}x determinism proof on ${suite.testFile} in ${surgery.branchName}`
      );
      const proof = await verifyDeterminism({
        targetDir: surgery.worktreeDir,
        testFile: suite.testFile,
        runs: config.proofRuns,
        runIteration: config.runIteration,
        onIteration: info => config.progress?.("proof", info),
        stopOnFailure: true
      });
      if (!proof.deterministic) {
        return rejectWithQuarantine(
          `Failed ${config.proofRuns}x determinism gate (${proof.passed}/${proof.executedRuns} passed): ${proof.sampleError.slice(0, 240)}`, proof
        );
      }
      if (getCandidateDiff(surgery.worktreeDir) !== diffText) {
        return rejectWithQuarantine("The patch changed during verification. Review the test side effects.", proof);
      }

      const commitSha = commitCandidatePatch({
        worktreeDir: surgery.worktreeDir,
        message: `fix(flakeclinic): cure ${suite.testFile} (${diagnosis.rootCauseCategory})`
      });
      appendShiftLog(
        logPath,
        "READY_FOR_APPROVAL",
        `${suite.testFile} ${suite.passed}/${suite.total} -> ${proof.passed}/${proof.requiredRuns} PASS · sonarPreGate=PASS · commit=${commitSha.slice(0, 7)}`
      );

      return {
        id: slugifySuite(suite.testFile),
        testFile: suite.testFile,
        status: "READY_FOR_APPROVAL",
        initialClassification: suite.classification,
        initialPassed: suite.passed,
        initialTotal: suite.total,
        proofPassed: proof.passed,
        proofTotal: proof.requiredRuns,
        rootCauseCategory: diagnosis.rootCauseCategory,
        diagnosisSummary: diagnosis.summary,
        fixStrategy: diagnosis.fixStrategy,
        branchName: surgery.branchName,
        worktreeDir: surgery.worktreeDir,
        commitSha,
        ...(config.captureDiff ? { diff: diffText } : {}),
        diffStats: diffCheck.stats,
        sonarPreGatePassed: true,
        tirionSessionId: surgery.tirionSessionId || diagnosis.tirionSessionId,
        costUsd: totalCost,
        inputTokens: totalIn,
        outputTokens: totalOut
      };
    }
  });

  return [diagnoseTool, surgeryTool, verifyTool];
}

/**
 * Run or resume a full FlakeClinic Night Shift session using Omega durable workflows
 * and headless Tirion supervision.
 */
export async function runNightShift({
  config,
  targetInput = "showcase-target",
  filter = null,
  fresh = false,
  resume = false,
  hours = 0,
  sweepIntervalMs = 15 * 60 * 1000,
  customInvoker = null,
  hangOnStep = null,
  hangTargetSuite = null
}) {
  const repoDir = prepareTargetRepository({
    sourceDir: targetInput.startsWith(".") || targetInput.includes("/") || targetInput.includes("\\")
      ? targetInput
      : join(config.rootDir, targetInput),
    sandboxDir: join(config.rootDir, ".targets", "showcase-work"),
    fresh: fresh && !resume
  });

  const stateDir = join(config.rootDir, ".flakeclinic");
  const runsDir = join(config.rootDir, "runs");
  const logPath = join(runsDir, "night-shift.log");
  const shiftStatePath = join(stateDir, "shift-state.json");
  const workflowStore = new FileWorkflowRunStore(join(stateDir, "omega-runs.json"));
  mkdirSync(join(stateDir, "candidates"), { recursive: true });
  mkdirSync(runsDir, { recursive: true });

  let shiftState = resume ? readJsonSafe(shiftStatePath, null) : null;
  const isResume = Boolean(shiftState);

  if (!shiftState) {
    shiftState = {
      shiftId: `shift-${Date.now()}`,
      targetDir: repoDir,
      startedAt: new Date().toISOString(),
      completedAt: null,
      status: "RUNNING",
      maxShiftUsd: config.maxShiftUsd,
      spentUsd: 0,
      crashRecoveryCount: 0,
      crashEvents: [],
      sweepsCompleted: 0,
      scoutReport: null,
      suiteResults: []
    };
    writeJsonAtomic(shiftStatePath, shiftState);
    appendShiftLog(logPath, "SHIFT_START", `id=${shiftState.shiftId} target=${repoDir} omegaModel=${config.omegaModel} tirionModel=${config.tirionModel}`);
  } else {
    shiftState.crashRecoveryCount += 1;
    appendShiftLog(logPath, "CRASH_RESUME", `Resuming shift ${shiftState.shiftId} (recovery #${shiftState.crashRecoveryCount})`);
  }

  // Step 1: Chaos Scout (skipped on resume if already saved to disk).
  config.signal?.throwIfAborted();
  if (isResume) config.progress?.("resume", { count: shiftState.crashRecoveryCount });
  if (!shiftState.scoutReport) {
    appendShiftLog(logPath, "SCOUT_START", `Hunting flaky tests (N=${config.huntRuns}${filter ? `, filter=${filter}` : ""})`);
    shiftState.scoutReport = await scoutRepository({
      targetDir: repoDir,
      runs: config.huntRuns,
      files: config.testFiles,
      runIteration: config.runIteration,
      onIteration: info => config.progress?.("hunt", info),
      filter
    });
    for (const clean of shiftState.scoutReport.cleanSuites) {
      shiftState.suiteResults.push({
        id: slugifySuite(clean.testFile),
        testFile: clean.testFile,
        status: "CLEAN",
        initialClassification: clean.classification,
        initialPassed: clean.passed,
        initialTotal: clean.total,
        proofPassed: clean.passed,
        proofTotal: clean.total,
        costUsd: 0,
        inputTokens: 0,
        outputTokens: 0
      });
      config.progress?.("result", { testFile: clean.testFile, status: "CLEAN" });
    }
    writeJsonAtomic(shiftStatePath, shiftState);
    config.progress?.("scout", {
      total: shiftState.scoutReport.suites.length,
      flaky: shiftState.scoutReport.flakySuites.length,
      broken: shiftState.scoutReport.brokenSuites.length,
      clean: shiftState.scoutReport.cleanSuites.length
    });
    appendShiftLog(
      logPath,
      "SCOUT_DONE",
      `total=${shiftState.scoutReport.suites.length} flaky=${shiftState.scoutReport.flakySuites.length} broken=${shiftState.scoutReport.brokenSuites.length} clean=${shiftState.scoutReport.cleanSuites.length}`
    );
  } else {
    appendShiftLog(logPath, "SCOUT_SKIPPED", `Loaded saved Scout checkpoint (${shiftState.scoutReport.suites.length} suites)`);
  }

  const adapter = new TirionSupervisorAdapter({
    config,
    sessionStorePath: join(stateDir, "omega-subagents.json"),
    artifactsDir: join(stateDir, "tirion-artifacts")
  });

  try {
    const candidates = [
      ...shiftState.scoutReport.flakySuites,
      ...shiftState.scoutReport.brokenSuites
    ];

    for (const suite of candidates) {
      const slug = slugifySuite(suite.testFile);
      const alreadyDone = shiftState.suiteResults.some((r) => r.testFile === suite.testFile);
      if (alreadyDone) {
        appendShiftLog(logPath, "STEP_SKIPPED", `Already finalized ${suite.testFile}; preserving previous result`);
        continue;
      }

      const cpPath = join(stateDir, "candidates", `${slug}.checkpoint.json`);
      const savedCp = isResume ? readJsonSafe(cpPath, null) : null;

      const tools = createCandidateTools({
        repoDir,
        stateDir,
        logPath,
        config,
        adapter,
        shiftState,
        customInvoker,
        hangOnStep: !hangTargetSuite || suite.testFile.includes(hangTargetSuite) ? hangOnStep : null
      });
      const registry = new ToolRegistry();
      for (const t of tools) registry.register(t);

      const runtime = new OmegaRuntime({
        tools: registry,
        providers: new ProviderRegistry().register(echoModel())
      });

      const streamEvents = [];
      const runner = new AgentWorkflowRunner({
        runtime,
        journal: false,
        onEvent: (event) => {
          streamEvents.push(event);
          if (event.kind !== "workflow.checkpointed") return;
          writeJsonAtomic(cpPath, {
            workflowRunId: event.workflowRunId,
            checkpoint: event.checkpoint
          });
          appendShiftLog(
            logPath,
            "OMEGA_CHECKPOINT",
            `suite=${slug} phase=${event.checkpoint.phase} superstep=${event.checkpoint.superstep} completed=[${(event.checkpoint.completedNodeIds || []).join(",")}] next=[${(event.checkpoint.nextNodeIds || []).join(",")}]`
          );
        }
      });

      const wf = buildCandidateWorkflow({ suiteSlug: slug, tools, model: echoModel() });

      let runOutput;
      if (savedCp?.checkpoint && (savedCp.checkpoint.nextNodeIds?.length || 0) > 0) {
        const nextList = savedCp.checkpoint.nextNodeIds.join(",");
        shiftState.crashEvents.push({
          at: new Date().toISOString(),
          suite: suite.testFile,
          resumedStep: nextList,
          note: `Recovered from superstep ${savedCp.checkpoint.superstep}; skipped completed [${(savedCp.checkpoint.completedNodeIds || []).join(", ")}]`
        });
        appendShiftLog(
          logPath,
          "OMEGA_RESUME",
          `Resuming ${suite.testFile} from superstep ${savedCp.checkpoint.superstep} next=[${nextList}]`
        );
        runOutput = await runner.resume(
          wf,
          { input: savedCp.checkpoint.state.input },
          { checkpoint: savedCp.checkpoint }
        );
      } else {
        runOutput = await runner.run(wf, { input: suite });
      }

      await workflowStore.save({
        workflow: wf,
        input: { input: suite },
        run: runOutput,
        metadata: { shiftId: shiftState.shiftId, suite: suite.testFile }
      });

      if (runOutput.status !== "succeeded") {
        throw new Error(`Omega workflow for ${suite.testFile} ended with status=${runOutput.status}`);
      }

      shiftState.suiteResults.push(runOutput.output);
      config.progress?.("result", { testFile: suite.testFile, status: runOutput.output.status });
      writeJsonAtomic(shiftStatePath, shiftState);
    }

    shiftState.sweepsCompleted = Math.max(1, shiftState.sweepsCompleted + 1);

    // Optional unattended multi-hour regression watch sweeps (for 6+ hour continuous shift runs).
    const targetEndMs = shiftState.watchUntil ?? config.watchUntil ?? Date.now() + Math.max(0, hours) * 3600 * 1000;
    shiftState.watchUntil = targetEndMs;
    writeJsonAtomic(shiftStatePath, shiftState);
    const shouldWatch = item => item.status === "READY_FOR_APPROVAL" || (config.watchClean && item.status === "CLEAN");
    while (Date.now() < targetEndMs && shiftState.suiteResults.some(shouldWatch)) {
      const remainingMs = targetEndMs - Date.now();
      const waitMs = Math.min(sweepIntervalMs, remainingMs);
      if (waitMs <= 0) break;
      appendShiftLog(
        logPath,
        "SHIFT_SLEEP",
        `Next overnight regression watch sweep in ${Math.round(waitMs / 1000)}s`
      );
      config.progress?.("watch", { nextSweep: Date.now() + waitMs, until: targetEndMs });
      await wait(waitMs, undefined, { signal: config.signal });

      shiftState.sweepsCompleted += 1;
      for (const item of shiftState.suiteResults) {
        if (!shouldWatch(item)) continue;
        const clean = item.status === "CLEAN";
        const targetDir = clean ? repoDir : item.worktreeDir;
        if (!targetDir || !existsSync(targetDir)) {
          item.status = "QUARANTINED";
          item.quarantineReason = "The isolated worktree was unavailable during regression checks.";
          continue;
        }
        const recheck = await verifyDeterminism({
          targetDir,
          testFile: item.testFile,
          runs: Math.min(20, config.proofRuns),
          runIteration: config.runIteration,
          onIteration: info => config.progress?.("recheck", info),
          stopOnFailure: true
        });
        item.lastRecheck = recheck;
        if (!recheck.deterministic) {
          item.status = "QUARANTINED";
          if (clean) item.initialClassification = "FLAKY";
          item.quarantineReason = (clean ? "A previously passing suite failed overnight. " : "The fix failed a later regression check. ") + recheck.sampleError.slice(0, 240);
          config.progress?.("result", { testFile: item.testFile, status: item.status });
        }
        appendShiftLog(
          logPath,
          "REGRESSION_WATCH",
          `sweep=${shiftState.sweepsCompleted} suite=${item.testFile} pass=${recheck.passed}/${recheck.executedRuns} deterministic=${recheck.deterministic}`
        );
      }
      shiftState.sonarSnapshot = await getSonarSnapshot(config);
      writeJsonAtomic(shiftStatePath, shiftState);
    }

    config.signal?.throwIfAborted();
    config.progress?.("report", { suites: shiftState.suiteResults.length });
    shiftState.sonarSnapshot = await getSonarSnapshot(config);
    shiftState.status = "COMPLETED";
    shiftState.completedAt = new Date().toISOString();
    shiftState.executiveSummary = await generateExecutiveHandover({
      omegaModel: config.omegaModel,
      report: buildMorningReport(shiftState),
      useLiveModel: !customInvoker
    });
    writeJsonAtomic(shiftStatePath, shiftState);

    const { report, markdown } = writeMorningReportFiles({
      jsonPath: join(runsDir, "morning-report.json"),
      mdPath: join(runsDir, "morning-report.md"),
      shiftState
    });
    for (const url of [config.slackWebhookUrl, config.discordWebhookUrl].filter(Boolean)) {
      try {
        await dispatchMorningWebhook({ webhookUrl: url, report });
      } catch (err) {
        appendShiftLog(logPath, "WEBHOOK_WARN", `Morning digest webhook skipped: ${err.message}`);
      }
    }
    appendShiftLog(
      logPath,
      "MORNING_REPORT",
      `cured=${report.metrics.primary.curedFlakes}/${report.metrics.primary.flakyDetected} quarantined=${report.quarantined.length} sonarGate=${report.sonarQube?.qualityGateStatus || "NONE"}`
    );

    return { shiftState, report, markdown };
  } finally {
    adapter.dispose();
  }
}

/**
 * Apply explicit human decision (approve/merge or revert) on a staged cure candidate.
 */
export function applyHumanDecision({ config, candidateId, decision }) {
  const stateDir = join(config.rootDir, ".flakeclinic");
  const runsDir = join(config.rootDir, "runs");
  const shiftStatePath = join(stateDir, "shift-state.json");
  const logPath = join(runsDir, "night-shift.log");

  const shiftState = readJsonSafe(shiftStatePath, null);
  if (!shiftState) {
    throw new Error("No shift state found. Run a shift first.");
  }

  const item = shiftState.suiteResults.find((r) => r.id === candidateId || r.testFile === candidateId);
  if (!item) {
    throw new Error(`Candidate not found: ${candidateId}`);
  }
  if (item.status !== "READY_FOR_APPROVAL") {
    throw new Error(`Candidate ${item.id} is in status ${item.status}, not READY_FOR_APPROVAL.`);
  }

  if (decision === "approve") {
    const merged = approveAndMergeCandidate({
      repoDir: shiftState.targetDir,
      branchName: item.branchName,
      worktreeDir: item.worktreeDir
    });
    item.status = "APPROVED_MERGED";
    item.mergeCommit = merged.mergeCommit;
    appendShiftLog(logPath, "HUMAN_APPROVE", `${item.testFile} merged to main (${merged.mergeCommit.slice(0, 7)})`);
  } else {
    revertCandidate({
      repoDir: shiftState.targetDir,
      branchName: item.branchName,
      worktreeDir: item.worktreeDir
    });
    item.status = "REVERTED";
    appendShiftLog(logPath, "HUMAN_REVERT", `${item.testFile} candidate reverted cleanly`);
  }

  writeJsonAtomic(shiftStatePath, shiftState);
  const { report } = writeMorningReportFiles({
    jsonPath: join(runsDir, "morning-report.json"),
    mdPath: join(runsDir, "morning-report.md"),
    shiftState
  });
  return { item, report };
}
