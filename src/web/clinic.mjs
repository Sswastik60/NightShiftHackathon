import { EventEmitter } from "node:events";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { REPO_ROOT } from "../config/env.mjs";
import { candidateChanges, slugifySuite } from "../integrations/worktree-manager.mjs";
import { discoverTestFiles, runSingleTestIteration } from "../runner/chaos-scout.mjs";
import { runNightShift, applyHumanDecision } from "../workflows/night-shift-workflow.mjs";
import { ClinicError, inside, requireThat, safeError, scrub } from "./common.mjs";
import { makeRepairInvoker } from "./repair.mjs";
import { guidedRepair } from "./showcase.mjs";
import { createWorker } from "./worker.mjs";

const sample = join(REPO_ROOT, "showcase-target");
const active = new Set(["scheduled", "queued", "running"]);
const actions = new Set(["publish", "refresh", "merge", "discard", "approve"]);
const localEnv = Object.fromEntries(["PATH", "TEMP", "TMP", "SystemRoot", "WINDIR"].map(key => [key, process.env[key]]));

export function summary(job) {
  const { id, created, status, repo, branch, sha, demo, runner, startAt, watchUntil, started, finished,
    canWrite, repair, huntRuns, proofRuns, error, last, totalFiles, dir } = job;
  return { id, created, status, repo, branch, sha, demo, runner, startAt, watchUntil, started, finished,
    canWrite, repair, huntRuns, proofRuns, error, last, totalFiles, dir };
}

function publicReport(job, state, report) {
  const items = state.suiteResults.map(item => {
    const scout = state.scoutReport.suites.find(suite => suite.testFile === item.testFile);
    const { worktreeDir, tirionSessionId, ...details } = item;
    return {
      ...details,
      diagnosisSummary: scrub(item.diagnosisSummary),
      quarantineReason: scrub(item.quarantineReason),
      sampleError: scrub(scout?.sampleError?.replaceAll(state.targetDir, job.repo), 1800),
      avgMs: scout?.avgDurationMs,
      proofExecuted: item.proofExecuted ?? (item.status === "READY_FOR_APPROVAL" ? item.proofTotal : 0)
    };
  });
  return {
    shiftId: job.id, startedAt: state.startedAt, completedAt: state.completedAt,
    recoveries: state.crashRecoveryCount, sweeps: state.sweepsCompleted,
    executiveSummary: scrub(state.executiveSummary || "", 1600),
    sonarQube: state.sonarSnapshot || null,
    usage: report.usage, budget: state.maxShiftUsd, items
  };
}

export function selection(body, inspection, now = Date.now()) {
  const { demo, startAt = now, watchUntil = 0 } = body;
  requireThat(typeof demo === "boolean", "Choose a source.");
  requireThat(Number.isSafeInteger(startAt) && startAt >= now - 60_000 && startAt <= now + 31 * 86400_000,
    "Schedule within the next 31 days.");
  requireThat(watchUntil === 0 || (Number.isSafeInteger(watchUntil) && watchUntil > startAt && watchUntil <= startAt + 24 * 3600_000),
    "End the watch within 24 hours of starting.");
  if (demo) {
    const files = discoverTestFiles(sample);
    return { demo, repo: "FlakeClinic / Sample API", branch: "main", dir: "", runner: "node",
      startAt, watchUntil, files, canWrite: false, repair: false };
  }
  requireThat(inspection?.sha && inspection.sha === body.sha && inspection.repo === body.repo &&
    inspection.branch === body.branch && inspection.expires > now, "Inspect this branch again. Its selection has expired.", 409);
  const project = inspection.projects.find(p => p.key === body.project);
  requireThat(project && ["jest", "vitest", "node", "pytest"].includes(body.runner) &&
    (project.runner === "pytest") === (body.runner === "pytest"), "Choose a supported test project.");
  const files = body.files;
  requireThat(Array.isArray(files) && files.length && files.length <= 80 &&
    files.every(name => project.files.includes(name)) && new Set(files.map(slugifySuite)).size === files.length,
    "Select 1–80 distinct test files from this project. Names must have unique branch identifiers.");
  return {
    demo, repo: inspection.repo, branch: inspection.branch, sha: inspection.sha, authenticated: inspection.authenticated,
    dir: project.dir, runner: body.runner, startAt, watchUntil, files, canWrite: inspection.canWrite,
    repair: body.repair === true
  };
}

export class Clinic extends EventEmitter {
  constructor({ store, root, config, github, tokenFor, worker = createWorker, maxWorkers = 2 }) {
    super();
    this.setMaxListeners(100);
    Object.assign(this, { store, root, config, github, tokenFor, worker, maxWorkers });
    this.active = new Map();
    this.deciding = new Set();
    this.closing = false;
  }

  start() {
    this.timer = setInterval(() => this.tick(), 2000);
    this.timer.unref();
    this.tick();
  }

  async close() {
    this.closing = true;
    clearInterval(this.timer);
    for (const task of this.active.values()) task.controller.abort();
    await Promise.allSettled([...this.active.values()].map(task => task.promise));
  }

  create(session, body) {
    requireThat(!this.store.jobs(session.owner).some(job => active.has(job.status)), "You already have a shift in progress.", 409);
    const opts = selection(body, session.inspection);
    const job = {
      ...opts, id: randomUUID(), owner: session.owner, created: Date.now(),
      huntRuns: this.config.huntRuns, proofRuns: this.config.proofRuns,
      totalFiles: opts.files.length, status: opts.startAt > Date.now() ? "scheduled" : "queued"
    };
    this.record(job, job.status);
    this.tick();
    return summary(this.store.job(job.id));
  }

  record(job, stage, info = {}) {
    job.last = this.store.append(job.id, stage, info);
    this.store.save(job);
    this.emit(job.id, { event: job.last, job: summary(job) });
  }

  tick() {
    if (this.closing) return;
    for (const job of this.store.jobs()) {
      if (this.active.size >= this.maxWorkers) break;
      if (job.startAt > Date.now() || this.active.has(job.id)) continue;
      if (job.demo && [...this.active.values()].some(entry => entry.demo)) continue;
      const controller = new AbortController();
      const promise = this.run(job, controller.signal)
        .catch(err => {
          if (this.closing) return;
          const cancelled = controller.signal.aborted;
          job.status = cancelled ? "cancelled" : "failed";
          if (!cancelled) {
            job.error = safeError(err);
            if (!(err instanceof ClinicError)) console.error("Shift " + job.id, scrub(err.message));
          }
          job.finished = Date.now();
          this.record(job, job.status);
        })
        .finally(() => { this.active.delete(job.id); this.tick(); });
      this.active.set(job.id, { controller, promise, demo: job.demo });
    }
  }

  async run(job, signal) {
    const dir = inside(this.root, job.id);
    const checkpoint = join(dir, ".flakeclinic", "shift-state.json");
    const resume = existsSync(checkpoint);
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    job.started ??= Date.now();
    job.status = "running";
    const progress = (stage, info) => { signal.throwIfAborted(); this.record(job, stage, info); };
    progress("prepare", { resume });
    let worker;
    const source = job.demo ? sample : inside(dir, "source");
    if (!job.demo) {
      if (!existsSync(source)) {
        const token = job.authenticated ? await this.tokenFor(job.owner) : null;
        const stats = await this.github.download(token, job, dir, signal);
        progress("download", stats);
      }
      requireThat(job.files.every(file => existsSync(inside(source, file))), "The downloaded snapshot is missing a selected test file.");
      worker = await this.worker({ source, project: job, signal, progress });
    }
    try {
      let completed = 0;
      const config = {
        ...this.config, rootDir: dir, skipProjectSnapshot: true, captureDiff: true,
        slackWebhookUrl: null, discordWebhookUrl: null, restrictedRepair: true, useOutputSchema: true,
        signal, watchUntil: job.watchUntil, watchClean: true, testFiles: job.files,
        huntRuns: job.huntRuns, proofRuns: job.proofRuns,
        runIteration: worker?.runIteration ?? (opts => {
          requireThat(job.demo, "No isolated test worker is available.", 503);
          signal.throwIfAborted();
          return runSingleTestIteration({ ...opts, env: localEnv, signal });
        }),
        progress(stage, info) {
          if (stage === "hunt") info = { ...info, completed: ++completed, attempts: job.files.length * job.huntRuns };
          progress(stage, info);
        }
      };
      const { shiftState, report } = await runNightShift({
        config, targetInput: source, resume, fresh: !resume,
        sweepIntervalMs: this.config.sweepIntervalMs,
        customInvoker: job.demo ? guidedRepair : makeRepairInvoker({ repair: job.repair, signal })
      });
      signal.throwIfAborted();
      job.report = publicReport(job, shiftState, report);
      job.finished = Date.now();
      job.status = "completed";
      progress("completed");
    } finally {
      await worker?.dispose();
    }
  }

  details(session, id) {
    const job = this.store.job(id, session.owner);
    return { ...summary(job), files: job.files, report: job.report, events: this.store.events(id) };
  }

  cancel(session, id) {
    const job = this.store.job(id, session.owner);
    requireThat(active.has(job.status), "This shift has already ended.", 409);
    const task = this.active.get(id);
    if (task) task.controller.abort();
    else {
      job.status = "cancelled";
      job.finished = Date.now();
      this.record(job, job.status);
    }
  }

  async decide(session, id, { candidate, action, commitSha }) {
    requireThat(actions.has(action), "Invalid review action.");
    requireThat(!this.deciding.has(id), "Another review is in progress.", 409);
    const job = this.store.job(id, session.owner);
    const item = job.report?.items.find(row => row.id === candidate);
    requireThat(job.status === "completed" && item?.status === "READY_FOR_APPROVAL" && commitSha === item.commitSha,
      "This patch is no longer awaiting review. Refresh the report.", 409);
    const dir = inside(this.root, id);
    this.deciding.add(id);
    try {
      if (job.demo || (action === "discard" && !item.publication?.number)) {
        requireThat(action === "discard" || (job.demo && action === "approve"), "Invalid local review action.");
        const result = applyHumanDecision({
          config: { rootDir: dir }, candidateId: item.id, decision: action === "discard" ? "revert" : "approve"
        });
        item.status = result.item.status;
        item.mergeCommit = result.item.mergeCommit;
      } else {
        requireThat(session.user && job.authenticated && job.canWrite && action !== "approve",
          "This shift does not have GitHub write access.", 403);
        const token = await this.tokenFor(session.owner);
        if (action === "publish") {
          requireThat(!item.publication?.number, "This patch has a pull request already.", 409);
          const state = JSON.parse(readFileSync(join(dir, ".flakeclinic", "shift-state.json"), "utf8"));
          const changes = candidateChanges(state.targetDir, item);
          await this.github.publish(token, job, item, changes, publication => {
            item.publication = publication;
            this.store.save(job);
          });
        } else {
          requireThat(item.publication?.number, "Open a pull request before this step.");
          Object.assign(item, await this.github.review(token, job, item.publication, action));
        }
      }
      this.record(job, "decision", { action, testFile: item.testFile, status: item.status });
      return this.details(session, id);
    } finally {
      this.deciding.delete(id);
    }
  }
}
