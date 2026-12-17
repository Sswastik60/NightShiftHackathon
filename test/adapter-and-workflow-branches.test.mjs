import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { TirionSupervisorAdapter } from "../src/integrations/tirion-adapter.mjs";
import { applyHumanDecision, runNightShift } from "../src/workflows/night-shift-workflow.mjs";
import { generateExecutiveHandover } from "../src/report/morning-report.mjs";

function initTinyFlakyRepo(rootDir, { mode = "flaky", multiFlake = false } = {}) {
  const repo = join(rootDir, "template");
  const counterFile = join(rootDir, "flake-counter.txt").replace(/\\/g, "/");
  mkdirSync(join(repo, "src"), { recursive: true });
  mkdirSync(join(repo, "test"), { recursive: true });
  writeFileSync(join(repo, "package.json"), JSON.stringify({ name: "tiny", type: "module" }, null, 2));
  writeFileSync(
    join(repo, "src", "calc.mjs"),
    `export function isReady(flip) { return ${mode === "broken" ? "false" : "flip"}; }\n`
  );

  if (mode === "clean") {
    writeFileSync(
      join(repo, "test", "calc.test.mjs"),
      `import test from "node:test";\nimport assert from "node:assert/strict";\nimport { isReady } from "../src/calc.mjs";\ntest("clean suite", () => { assert.equal(isReady(true), true); });\n`
    );
  } else if (mode === "broken") {
    writeFileSync(
      join(repo, "test", "calc.test.mjs"),
      `import test from "node:test";\nimport assert from "node:assert/strict";\nimport { isReady } from "../src/calc.mjs";\ntest("deterministic fail", () => { assert.equal(isReady(true), true); });\n`
    );
  } else {
    // Reproducible alternating failure: odd Scout iterations pass, even fail -> always 50% intermittent!
    const makeFlakyTest = (label) =>
      [
        `import test from "node:test";`,
        `import assert from "node:assert/strict";`,
        `import { existsSync, readFileSync, writeFileSync } from "node:fs";`,
        `test("${label}", () => {`,
        `  const f = "${counterFile}-${label}";`,
        `  const n = existsSync(f) ? Number(readFileSync(f, "utf8")) + 1 : 1;`,
        `  writeFileSync(f, String(n));`,
        `  assert.equal(n % 2, 1, "Simulated intermittent timing miss");`,
        `});`
      ].join("\n") + "\n";

    writeFileSync(join(repo, "test", "calc.test.mjs"), makeFlakyTest("calc"));
    if (multiFlake) {
      writeFileSync(join(repo, "test", "other.test.mjs"), makeFlakyTest("other"));
    }
  }

  execFileSync("git", ["init", "-b", "main"], { cwd: repo, stdio: "pipe" });
  execFileSync("git", ["config", "user.email", "test@flakeclinic.local"], { cwd: repo, stdio: "pipe" });
  execFileSync("git", ["config", "user.name", "Test"], { cwd: repo, stdio: "pipe" });
  execFileSync("git", ["add", "."], { cwd: repo, stdio: "pipe" });
  execFileSync("git", ["commit", "-m", "init"], { cwd: repo, stdio: "pipe" });
  return repo;
}

function makeTestConfig(rootDir, overrides = {}) {
  return {
    rootDir,
    sonarRegion: "eu",
    sonarHostUrl: "http://127.0.0.1:9", // Fast-fails gracefully in fetchSonarCloudSnapshot
    sonarOrg: "sswastik60",
    sonarProjectKey: "Sswastik60_NightShiftHackathon",
    sonarToken: "",
    maxShiftUsd: 2.5,
    huntRuns: 4,
    proofRuns: 4,
    tirionBin: "tirion",
    tirionProvider: "google",
    tirionModel: "gemini-3.1-flash-lite",
    tirionFallbackModels: ["gemini-3.5-flash-lite"],
    useOutputSchema: false,
    omegaModel: "groq:openai/gpt-oss-20b",
    slackWebhookUrl: "",
    discordWebhookUrl: "",
    ...overrides
  };
}

test("TirionSupervisorAdapter captures streaming session_id, result-file usage, stdout fallback, and rate-limit model fallback", async () => {
  const root = mkdtempSync(join(tmpdir(), "fc-adapter-"));
  try {
    const calls = [];
    const adapter = new TirionSupervisorAdapter({
      config: makeTestConfig(root, { useOutputSchema: true }),
      sessionStorePath: join(root, "subagents.json"),
      artifactsDir: join(root, "artifacts"),
      sandboxFactory: () => ({
        mode: "local",
        async run(cmd) {
          calls.push(cmd.args);
          const resultIdx = cmd.args.indexOf("--result-file");
          const resultPath = cmd.args[resultIdx + 1];
          const modelIdx = cmd.args.indexOf("--build-base-model");
          const modelName = cmd.args[modelIdx + 1];

          if (calls.length === 1) {
            cmd.onStdoutChunk?.(`${JSON.stringify({ type: "session", session_id: "sess_live_1" })}\n`);
            writeFileSync(
              resultPath,
              JSON.stringify({
                schema_version: 1,
                session_id: "sess_live_1",
                final_text:
                  '{"rootCauseCategory":"timing","summary":"fixed","targetFiles":["src/a.mjs"],"fixStrategy":"await","isDeterministicAppBug":false,"safeToAutoFix":true}',
                usage: { session: { estimated_usd_micros: 15000, input_tokens: 1200, output_tokens: 80 } }
              })
            );
            return { exitCode: 0, stdout: "", stderr: "", timedOut: false, cancelled: false };
          }

          if (calls.length === 2 && modelName === "gemini-3.1-flash-lite") {
            return {
              exitCode: 1,
              stdout: JSON.stringify({
                schema_version: 1,
                session_id: "sess_rl_1",
                error: "rate limited (429): Quota exceeded",
                usage: { session: { estimated_usd_micros: 5000, input_tokens: 400, output_tokens: 10 } }
              }),
              stderr: "rate limited",
              timedOut: false,
              cancelled: false
            };
          }

          return {
            exitCode: 0,
            stdout: JSON.stringify({
              schema_version: 1,
              session_id: "sess_fallback_2",
              final_text: "patched cleanly",
              usage: { session: { estimated_usd_micros: 10000, input_tokens: 800, output_tokens: 40 } }
            }),
            stderr: "",
            timedOut: false,
            cancelled: false
          };
        }
      })
    });

    const seenSids = [];
    const diagRes = await adapter.invoke({
      role: "diagnose",
      workDir: root,
      taskPrompt: "Diagnose test race",
      onSessionId: (sid) => seenSids.push(sid)
    });

    assert.equal(diagRes.ok, true);
    assert.equal(diagRes.tirionSessionId, "sess_live_1");
    assert.deepEqual(seenSids, ["sess_live_1"]);
    assert.equal(diagRes.usage.costUsd, 0.015);
    assert.ok(calls[0].includes("--output-schema"));

    const cureRes = await adapter.invoke({
      role: "cure",
      workDir: root,
      taskPrompt: "Cure flake",
      resumeSessionId: "sess_prev_9"
    });
    assert.ok(calls[1].includes("--resume"));
    assert.equal(cureRes.ok, true);
    assert.equal(cureRes.tirionSessionId, "sess_fallback_2");
    assert.equal(cureRes.usage.costUsd, 0.015);
    assert.equal(cureRes.usage.inputTokens, 1200);
    assert.equal(calls.length, 3);

    adapter.dispose();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("night-shift workflow enforces deterministic quarantine, AST guard, Sonar pre-gate, and invalid JSON quarantine", async () => {
  const root1 = mkdtempSync(join(tmpdir(), "fc-branch-1-"));
  const root2 = mkdtempSync(join(tmpdir(), "fc-branch-2-"));
  const root3 = mkdtempSync(join(tmpdir(), "fc-branch-3-"));
  const root4 = mkdtempSync(join(tmpdir(), "fc-branch-4-"));
  try {
    // 1) Deterministic 0/N bug -> quarantined cleanly without calling invoker
    const brokenRepo = initTinyFlakyRepo(root1, { mode: "broken" });
    let invokerCalled = false;
    const brokenShift = await runNightShift({
      config: makeTestConfig(root1),
      targetInput: brokenRepo,
      fresh: true,
      customInvoker: async () => {
        invokerCalled = true;
        return { ok: true };
      }
    });
    assert.equal(invokerCalled, false);
    assert.equal(brokenShift.report.quarantined.length, 1);
    assert.match(brokenShift.report.quarantined[0].quarantineReason, /Deterministic 0\/4 failure/);

    // 2) AST guard (.skip) blocks unsafe patch and reverts worktree cleanly
    const flakyRepo2 = initTinyFlakyRepo(root2, { mode: "flaky" });
    const astBlocked = await runNightShift({
      config: makeTestConfig(root2),
      targetInput: flakyRepo2,
      fresh: true,
      customInvoker: async ({ role, workDir }) => {
        if (role === "diagnose") {
          return {
            ok: true,
            tirionSessionId: "sess_d_ast",
            usage: { costUsd: 0.01, inputTokens: 100, outputTokens: 20 },
            finalText: JSON.stringify({
              rootCauseCategory: "timing race",
              summary: "racy",
              targetFiles: ["test/calc.test.mjs"],
              fixStrategy: "stabilize",
              isDeterministicAppBug: false,
              safeToAutoFix: true
            })
          };
        }
        writeFileSync(
          join(workDir, "test", "calc.test.mjs"),
          `import test from "node:test";\ntest.skip("calc", () => {});\n`
        );
        return { ok: true, tirionSessionId: "sess_c_ast", usage: { costUsd: 0.01 }, finalText: "skipped" };
      }
    });
    assert.equal(astBlocked.report.quarantined.length, 1);
    assert.match(astBlocked.report.quarantined[0].quarantineReason, /AST\/Diff guard blocked patch/);

    // 3) Sonar static pre-gate blocks eval() introduction
    const flakyRepo3 = initTinyFlakyRepo(root3, { mode: "flaky" });
    const sonarBlocked = await runNightShift({
      config: makeTestConfig(root3),
      targetInput: flakyRepo3,
      fresh: true,
      customInvoker: async ({ role, workDir }) => {
        if (role === "diagnose") {
          return {
            ok: true,
            tirionSessionId: "sess_d_sonar",
            usage: { costUsd: 0.01, inputTokens: 100, outputTokens: 20 },
            finalText: JSON.stringify({
              rootCauseCategory: "timing race",
              summary: "racy",
              targetFiles: ["test/calc.test.mjs"],
              fixStrategy: "stabilize",
              isDeterministicAppBug: false,
              safeToAutoFix: true
            })
          };
        }
        writeFileSync(
          join(workDir, "test", "calc.test.mjs"),
          `import test from "node:test";\nimport assert from "node:assert/strict";\ntest("calc", () => { assert.equal(eval("1+1"), 2); });\n`
        );
        return { ok: true, tirionSessionId: "sess_c_sonar", usage: { costUsd: 0.01 }, finalText: "eval" };
      }
    });
    assert.equal(sonarBlocked.report.quarantined.length, 1);
    assert.match(sonarBlocked.report.quarantined[0].quarantineReason, /SonarQube static pre-gate failed/);

    // 4) Non-JSON diagnosis output quarantines gracefully
    const flakyRepo4 = initTinyFlakyRepo(root4, { mode: "flaky" });
    const badJsonShift = await runNightShift({
      config: makeTestConfig(root4),
      targetInput: flakyRepo4,
      fresh: true,
      customInvoker: async () => ({
        ok: true,
        tirionSessionId: "sess_bad_json",
        usage: { costUsd: 0.005 },
        finalText: "not valid json output"
      })
    });
    assert.equal(badJsonShift.report.quarantined.length, 1);
    assert.match(badJsonShift.report.quarantined[0].quarantineReason, /Invalid structured diagnosis output/);
  } finally {
    rmSync(root1, { recursive: true, force: true });
    rmSync(root2, { recursive: true, force: true });
    rmSync(root3, { recursive: true, force: true });
    rmSync(root4, { recursive: true, force: true });
  }
});

test("night-shift workflow enforces budget cap, regression sweeps, determinism failure quarantine, and human revert", async () => {
  const root1 = mkdtempSync(join(tmpdir(), "fc-budget-"));
  const root2 = mkdtempSync(join(tmpdir(), "fc-rev-"));
  try {
    // 1) Budget cap + determinism failure across two flaky suites
    const twoFlakeRepo = initTinyFlakyRepo(root1, { mode: "flaky", multiFlake: true });
    const budgetShift = await runNightShift({
      config: makeTestConfig(root1, { maxShiftUsd: 0.01 }),
      targetInput: twoFlakeRepo,
      fresh: true,
      customInvoker: async ({ role, suite }) => {
        if (role === "diagnose") {
          return {
            ok: true,
            tirionSessionId: `sess_d_${suite.testFile}`,
            usage: { costUsd: 0.02, inputTokens: 200, outputTokens: 20 },
            finalText: JSON.stringify({
              rootCauseCategory: "timing race",
              summary: "racy",
              targetFiles: [suite.testFile],
              fixStrategy: "fix",
              isDeterministicAppBug: false,
              safeToAutoFix: false
            })
          };
        }
        return { ok: true, usage: { costUsd: 0 } };
      }
    });
    assert.equal(budgetShift.report.quarantined.length, 2);
    assert.ok(
      budgetShift.report.quarantined.some((q) => /Shift spend budget/.test(q.quarantineReason)),
      "Expected second suite to stop at budget cap"
    );

    // 2) Full cure + overnight sweep loop + explicit REVERT + MorningOfficer offline summary
    const repo2 = initTinyFlakyRepo(root2, { mode: "flaky" });
    const config2 = makeTestConfig(root2);
    const shift2 = await runNightShift({
      config: config2,
      targetInput: repo2,
      fresh: true,
      hours: 0.00012,
      sweepIntervalMs: 80,
      customInvoker: async ({ role, workDir }) => {
        if (role === "diagnose") {
          return {
            ok: true,
            tirionSessionId: "sess_d_rev",
            usage: { costUsd: 0.01, inputTokens: 100, outputTokens: 20 },
            finalText: JSON.stringify({
              rootCauseCategory: "timing race",
              summary: "racy counter",
              targetFiles: ["test/calc.test.mjs"],
              fixStrategy: "make deterministic",
              isDeterministicAppBug: false,
              safeToAutoFix: true
            })
          };
        }
        writeFileSync(
          join(workDir, "test", "calc.test.mjs"),
          `import test from "node:test";\nimport assert from "node:assert/strict";\ntest("calc", () => { assert.equal(1 + 1, 2); });\n`
        );
        return {
          ok: true,
          tirionSessionId: "sess_c_rev",
          usage: { costUsd: 0.01, inputTokens: 100, outputTokens: 20 },
          finalText: "fixed"
        };
      }
    });

    assert.equal(shift2.report.readyForApproval.length, 1);
    assert.ok(shift2.report.sweepsCompleted >= 2);
    assert.match(shift2.markdown, /Omega MorningOfficer Brief/);

    const id = shift2.report.readyForApproval[0].id;
    const reverted = applyHumanDecision({ config: config2, candidateId: id, decision: "revert" });
    assert.equal(reverted.item.status, "REVERTED");
    assert.throws(() => applyHumanDecision({ config: config2, candidateId: id, decision: "approve" }), /not READY_FOR_APPROVAL/);
    assert.throws(() => applyHumanDecision({ config: config2, candidateId: "nonexistent", decision: "approve" }), /not found/);

    const brief = await generateExecutiveHandover({
      omegaModel: "groq:openai/gpt-oss-20b",
      report: shift2.report,
      useLiveModel: false
    });
    assert.match(brief, /Morning handover/);
  } finally {
    rmSync(root1, { recursive: true, force: true });
    rmSync(root2, { recursive: true, force: true });
  }
});
