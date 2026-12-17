#!/usr/bin/env node
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadConfig } from "./config/env.mjs";
import { fetchSonarCloudSnapshot } from "./integrations/sonarqube-client.mjs";
import { buildMorningReport, renderMorningReportMarkdown } from "./report/morning-report.mjs";
import { applyHumanDecision, runNightShift } from "./workflows/night-shift-workflow.mjs";

function parseArgs(argv) {
  const positionals = [];
  const flags = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("--")) {
      positionals.push(token);
      continue;
    }
    const key = token.slice(2);
    const next = argv[i + 1];
    if (next !== undefined && !next.startsWith("--")) {
      flags[key] = next;
      i += 1;
    } else {
      flags[key] = true;
    }
  }
  return { command: positionals[0] || "help", positionals: positionals.slice(1), flags };
}

function readShiftState(config) {
  const filePath = join(config.rootDir, ".flakeclinic", "shift-state.json");
  if (!existsSync(filePath)) return null;
  return JSON.parse(readFileSync(filePath, "utf8"));
}

async function runPullPlugDemo(config, flags) {
  const filter = typeof flags.filter === "string" ? flags.filter : "batch-order";
  const selfPath = fileURLToPath(import.meta.url);
  const childArgs = [
    selfPath,
    "shift",
    "--target",
    typeof flags.target === "string" ? flags.target : "showcase-target",
    "--filter",
    filter,
    "--fresh",
    "--hang-step",
    "apply_surgery",
    "--hang-suite",
    filter
  ];

  const logFile = join(config.rootDir, "runs", "night-shift.log");
  const priorLogLen = existsSync(logFile) ? readFileSync(logFile, "utf8").length : 0;
  console.log(`[pull-plug-demo] Launching child process (filter=${filter}) that will stall inside apply_surgery...`);
  const child = spawn(process.execPath, childArgs, {
    cwd: config.rootDir,
    stdio: ["ignore", "pipe", "pipe"]
  });

  const cpPath = join(config.rootDir, ".flakeclinic", "candidates");
  const start = Date.now();
  let killed = false;

  while (Date.now() - start < 90_000) {
    if (child.exitCode !== null) {
      throw new Error(`Child exited early with code ${child.exitCode}`);
    }
    if (existsSync(logFile) && readFileSync(logFile, "utf8").slice(priorLogLen).includes("HANG_INJECTED")) {
      console.log("[pull-plug-demo] Omega checkpoint saved & Tirion worktree active. Sending SIGKILL now!");
      child.kill("SIGKILL");
      killed = true;
      break;
    }
    await new Promise((r) => setTimeout(r, 250));
  }

  if (!killed) {
    child.kill("SIGKILL");
    throw new Error(`Timed out waiting for child to reach apply_surgery in ${cpPath}`);
  }

  await new Promise((resolveExit) => child.once("exit", resolveExit));
  console.log("[pull-plug-demo] Child terminated. Resuming from saved Omega checkpoint...");

  const resumed = await runNightShift({
    config,
    targetInput: typeof flags.target === "string" ? flags.target : "showcase-target",
    filter,
    resume: true
  });
  console.log(resumed.markdown);
}

async function main() {
  const config = loadConfig();
  const { command, positionals, flags } = parseArgs(process.argv.slice(2));

  if (flags.runs) config.huntRuns = Math.max(1, Number(flags.runs));
  if (flags.proof) config.proofRuns = Math.max(1, Number(flags.proof));

  switch (command) {
    case "shift": {
      const result = await runNightShift({
        config,
        targetInput: typeof flags.target === "string" ? flags.target : "showcase-target",
        filter: typeof flags.filter === "string" ? flags.filter : null,
        fresh: Boolean(flags.fresh),
        resume: Boolean(flags.resume),
        hours: flags.hours ? Number(flags.hours) : 0,
        sweepIntervalMs: flags["interval-ms"] ? Number(flags["interval-ms"]) : 15 * 60 * 1000,
        hangOnStep: typeof flags["hang-step"] === "string" ? flags["hang-step"] : null,
        hangTargetSuite: typeof flags["hang-suite"] === "string" ? flags["hang-suite"] : null
      });
      console.log(result.markdown);
      break;
    }
    case "resume": {
      const result = await runNightShift({
        config,
        targetInput: typeof flags.target === "string" ? flags.target : "showcase-target",
        resume: true,
        hours: flags.hours ? Number(flags.hours) : 0
      });
      console.log(result.markdown);
      break;
    }
    case "status": {
      const state = readShiftState(config);
      if (!state) {
        console.log("No shift state yet. Run `npm run shift` first.");
        return;
      }
      console.log(JSON.stringify({
        shiftId: state.shiftId,
        status: state.status,
        sweepsCompleted: state.sweepsCompleted,
        crashRecoveryCount: state.crashRecoveryCount,
        spentUsd: state.spentUsd,
        results: state.suiteResults.map((r) => ({
          id: r.id,
          testFile: r.testFile,
          status: r.status,
          before: `${r.initialPassed}/${r.initialTotal}`,
          after: `${r.proofPassed}/${r.proofTotal}`
        }))
      }, null, 2));
      break;
    }
    case "report": {
      const state = readShiftState(config);
      if (!state) {
        console.log("No shift state yet. Run `npm run shift` first.");
        return;
      }
      const report = buildMorningReport(state);
      console.log(renderMorningReportMarkdown(report));
      break;
    }
    case "approve":
    case "revert": {
      const candidateId = positionals[0];
      if (!candidateId) {
        throw new Error(`Usage: flakeclinic ${command} <candidate-id>`);
      }
      const { item, report } = applyHumanDecision({ config, candidateId, decision: command });
      console.log(`${command.toUpperCase()} completed for ${item.testFile} -> status=${item.status}`);
      console.log(`Remaining awaiting approval: ${report.needsHumanCount}`);
      break;
    }
    case "sonar-status": {
      const snapshot = await fetchSonarCloudSnapshot({
        hostUrl: config.sonarHostUrl,
        projectKey: config.sonarProjectKey,
        token: config.sonarToken
      });
      console.log(JSON.stringify(snapshot, null, 2));
      break;
    }
    case "pull-plug-demo": {
      await runPullPlugDemo(config, flags);
      break;
    }
    default: {
      console.log([
        "FlakeClinic CLI",
        "Commands:",
        "  shift [--target showcase-target] [--filter <name>] [--fresh] [--hours <n>] [--runs 20] [--proof 50]",
        "  resume [--hours <n>]",
        "  status",
        "  report",
        "  approve <candidate-id>",
        "  revert <candidate-id>",
        "  sonar-status",
        "  pull-plug-demo [--filter batch-order]"
      ].join("\n"));
    }
  }
}

try {
  await main();
} catch (err) {
  console.error(`[flakeclinic] Error: ${err.message}`);
  process.exitCode = 1;
}
