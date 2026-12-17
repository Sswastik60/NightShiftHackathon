import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { applyHumanDecision, runNightShift } from "../src/workflows/night-shift-workflow.mjs";

function readLines(filePath) {
  if (!existsSync(filePath)) return [];
  return readFileSync(filePath, "utf8")
    .split(/\r?\n/)
    .filter(Boolean)
    .map((l) => JSON.parse(l));
}

function makeFakeInvoker(effectsFile, workTargetFile) {
  return async ({ role, workDir, resumeSessionId }) => {
    appendFileSync(effectsFile, JSON.stringify({ role, resumeSessionId: resumeSessionId || null }) + "\n");
    if (role === "diagnose") {
      return {
        ok: true,
        tirionSessionId: "sess_diag_1",
        usage: { costUsd: 0.005, inputTokens: 1000, outputTokens: 80 },
        finalText: JSON.stringify({
          rootCauseCategory: "order-dependency",
          summary: "Promise.all pushes out of order",
          targetFiles: ["src/order.mjs"],
          fixStrategy: "Return mapped Promise.all directly",
          isDeterministicAppBug: false,
          safeToAutoFix: true
        })
      };
    }
    writeFileSync(
      join(workDir, workTargetFile),
      "export async function runItems(items, fn) {\n  return Promise.all(items.map((x) => fn(x)));\n}\n"
    );
    return {
      ok: true,
      tirionSessionId: resumeSessionId || "sess_cure_1",
      usage: { costUsd: 0.01, inputTokens: 2000, outputTokens: 120 },
      finalText: "Cured."
    };
  };
}

test("SIGKILL mid-surgery resumes from Omega checkpoint without repeating Scout or Diagnosis", async () => {
  const root = mkdtempSync(join(tmpdir(), "fc-plug-"));
  const tpl = join(root, "sample-src");
  const workspace = join(root, "workspace");
  const effectsFile = join(root, "effects.jsonl");

  try {
    mkdirSync(join(tpl, "src"), { recursive: true });
    mkdirSync(join(tpl, "test"), { recursive: true });
    writeFileSync(join(tpl, "package.json"), JSON.stringify({ name: "sample", type: "module" }));
    writeFileSync(
      join(tpl, "src", "order.mjs"),
      [
        "export async function runItems(items, fn) {",
        "  const out = [];",
        "  await Promise.all(items.map(async (x) => { out.push(await fn(x)); }));",
        "  return out;",
        "}"
      ].join("\n")
    );
    writeFileSync(
      join(tpl, "test", "order.test.mjs"),
      [
        "import test from 'node:test';",
        "import assert from 'node:assert/strict';",
        "import { runItems } from '../src/order.mjs';",
        "test('preserves order', async () => {",
        "  const iter = Number(process.env.FLAKECLINIC_STRESS_ITERATION || '1');",
        "  const res = await runItems(['a', 'b'], async (x) => {",
        "    const delay = x === 'a' ? (iter % 2 === 0 ? 18 : 1) : 8;",
        "    await new Promise((r) => setTimeout(r, delay));",
        "    return x.toUpperCase();",
        "  });",
        "  assert.deepEqual(res, ['A', 'B']);",
        "});"
      ].join("\n")
    );

    const runnerScript = join(root, "child-run.mjs");
    const workflowImportUrl = pathToFileURL(join(process.cwd(), "src/workflows/night-shift-workflow.mjs")).href;
    writeFileSync(
      runnerScript,
      [
        `import { runNightShift } from ${JSON.stringify(workflowImportUrl)};`,
        `import { appendFileSync, writeFileSync } from 'node:fs';`,
        `import { join } from 'node:path';`,
        `const [mode, rootDir, tplDir, effectsPath] = process.argv.slice(2);`,
        `const config = {`,
        `  rootDir,`,
        `  sonarHostUrl: 'https://sonarcloud.io',`,
        `  sonarProjectKey: 'Sswastik60_NightShiftHackathon',`,
        `  sonarToken: '',`,
        `  maxShiftUsd: 2.5,`,
        `  huntRuns: 6,`,
        `  proofRuns: 10,`,
        `  tirionProvider: 'google',`,
        `  tirionModel: 'gemini-3.1-flash-lite',`,
        `  omegaModel: 'groq:openai/gpt-oss-20b'`,
        `};`,
        `const invoker = async ({ role, workDir, resumeSessionId }) => {`,
        `  appendFileSync(effectsPath, JSON.stringify({ role, resumeSessionId: resumeSessionId || null }) + '\\n');`,
        `  if (role === 'diagnose') {`,
        `    return {`,
        `      ok: true,`,
        `      tirionSessionId: 'sess_diag_1',`,
        `      usage: { costUsd: 0.005, inputTokens: 1000, outputTokens: 80 },`,
        `      finalText: JSON.stringify({`,
        `        rootCauseCategory: 'order-dependency',`,
        `        summary: 'Promise.all pushes out of order',`,
        `        targetFiles: ['src/order.mjs'],`,
        `        fixStrategy: 'Return mapped Promise.all',`,
        `        isDeterministicAppBug: false,`,
        `        safeToAutoFix: true`,
        `      })`,
        `    };`,
        `  }`,
        `  writeFileSync(join(workDir, 'src/order.mjs'), 'export async function runItems(items, fn) { return Promise.all(items.map((x) => fn(x))); }\\n');`,
        `  return { ok: true, tirionSessionId: resumeSessionId || 'sess_cure_1', usage: { costUsd: 0.01, inputTokens: 2000, outputTokens: 120 }, finalText: 'fixed' };`,
        `};`,
        `await runNightShift({`,
        `  config,`,
        `  targetInput: tplDir,`,
        `  fresh: mode === 'crash',`,
        `  resume: mode === 'resume',`,
        `  hangOnStep: mode === 'crash' ? 'apply_surgery' : null,`,
        `  customInvoker: invoker`,
        `});`
      ].join("\n")
    );

    const child = spawn(process.execPath, [runnerScript, "crash", workspace, tpl, effectsFile], {
      cwd: process.cwd(),
      stdio: ["ignore", "pipe", "pipe"]
    });
    let childErr = "";
    child.stderr.on("data", (c) => {
      childErr += c.toString("utf8");
    });

    const logFile = join(workspace, "runs", "night-shift.log");
    const deadline = Date.now() + 25_000;
    let reachedHang = false;
    while (Date.now() < deadline) {
      if (child.exitCode !== null) {
        const logTxt = existsSync(logFile) ? readFileSync(logFile, "utf8") : "(no log)";
        assert.fail(`Child exited prematurely (${child.exitCode}): ${childErr}\nLOG:\n${logTxt}`);
      }
      if (existsSync(logFile) && readFileSync(logFile, "utf8").includes("HANG_INJECTED")) {
        reachedHang = true;
        child.kill("SIGKILL");
        break;
      }
      await new Promise((r) => setTimeout(r, 100));
    }
    assert.equal(reachedHang, true, "Child must reach apply_surgery checkpoint before SIGKILL");
    await new Promise((r) => child.once("exit", r));

    // Resume in a fresh process / direct call
    const config = {
      rootDir: workspace,
      sonarHostUrl: "https://sonarcloud.io",
      sonarProjectKey: "Sswastik60_NightShiftHackathon",
      sonarToken: "",
      maxShiftUsd: 2.5,
      huntRuns: 6,
      proofRuns: 10,
      tirionProvider: "google",
      tirionModel: "gemini-3.1-flash-lite",
      omegaModel: "groq:openai/gpt-oss-20b"
    };
    const resumed = await runNightShift({
      config,
      targetInput: tpl,
      resume: true,
      customInvoker: makeFakeInvoker(effectsFile, "src/order.mjs")
    });

    const effects = readLines(effectsFile);
    const diagnoseCalls = effects.filter((e) => e.role === "diagnose");
    const cureCalls = effects.filter((e) => e.role === "cure");

    // Critical invariant: diagnose_draft NEVER runs twice after SIGKILL recovery!
    assert.equal(diagnoseCalls.length, 1);
    assert.equal(cureCalls.length, 1);
    assert.ok(cureCalls[0].resumeSessionId, "Resumed surgery must carry saved Tirion session id");

    assert.equal(resumed.report.resumedFromCrashCount, 1);
    assert.equal(resumed.report.crashEvents.length, 1);
    assert.equal(resumed.report.metrics.primary.curedFlakes, 1);
    assert.equal(resumed.report.readyForApproval[0].proofPassed, 10);

    // Explicit human approval merges into main cleanly
    const decision = applyHumanDecision({
      config,
      candidateId: resumed.report.readyForApproval[0].id,
      decision: "approve"
    });
    assert.equal(decision.item.status, "APPROVED_MERGED");
    assert.equal(decision.report.needsHumanCount, 0);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
