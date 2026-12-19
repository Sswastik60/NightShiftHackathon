import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { startServer } from "../src/web/server.mjs";
import { validateEdits } from "../src/web/repair.mjs";
import { discoverProjects } from "../src/web/snapshot.mjs";

function makeTempDir(prefix) {
  return mkdtempSync(join(tmpdir(), prefix));
}

test("discoverProjects classifies node, jest, vitest, pytest, and unsupported suites in monorepos", () => {
  const projects = discoverProjects(
    [
      "package.json",
      "test/root.test.mjs",
      "packages/ui/package.json",
      "packages/ui/src/btn.test.tsx",
      "services/api/requirements.txt",
      "services/api/tests/test_health.py",
      "legacy/package.json",
      "legacy/test/old.spec.js"
    ],
    {
      "package.json": { scripts: { test: "node --test" } },
      "packages/ui/package.json": { devDependencies: { vitest: "^3.0.0" }, scripts: { test: "vitest run" } },
      "legacy/package.json": { scripts: { test: "mocha" } }
    }
  );
  const byDir = Object.fromEntries(projects.map((p) => [p.dir, p]));
  assert.equal(byDir[""].runner, "node");
  assert.equal(byDir["packages/ui/"].runner, "vitest");
  assert.equal(byDir["services/api/"].runner, "pytest");
  assert.equal(byDir["legacy/"].runner, "unsupported");
});

test("validateEdits enforces exact single-match edits and assertion preservation", () => {
  const files = new Map([
    ["src/app.js", "export const ok = false;\n"],
    ["test/app.test.js", "assert.equal(ok, true);\n"]
  ]);
  const good = validateEdits(
    JSON.stringify({
      edits: [{ file: "src/app.js", before: "export const ok = false;", after: "export const ok = true;" }]
    }),
    files
  );
  assert.equal(good.get("src/app.js"), "export const ok = true;\n");

  assert.throws(() =>
    validateEdits(
      JSON.stringify({
        edits: [{ file: "test/app.test.js", before: "assert.equal(ok, true);", after: "assert.equal(true, true);" }]
      }),
      files
    )
  );
});

test("web server API handles session CSRF, public repo inspect, SSE live stream, and demo approve/discard", async (t) => {
  const dir = makeTempDir("fc-web-test-");

  const sha = "a".repeat(40);
  const fakeGitHub = {
    async branches(_token, name) {
      return {
        name,
        defaultBranch: "main",
        private: false,
        canWrite: false,
        branches: [{ name: "main", sha }]
      };
    },
    async inspect(_token, _name, _branch) {
      return {
        sha,
        projects: [{ key: "js:", dir: "", runner: "node", files: ["test/sample.test.mjs"] }]
      };
    }
  };

  const app = await startServer({
    port: 0,
    dir,
    github: fakeGitHub,
    config: { huntRuns: 8, proofRuns: 6, maxShiftUsd: 1.5, skipProjectSnapshot: true }
  });
  t.after(async () => {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  });

  const stateRes = await fetch(`${app.origin}/api/state`);
  assert.equal(stateRes.status, 200);
  const cookie = stateRes.headers.get("set-cookie").split(";")[0];
  const state = await stateRes.json();
  assert.equal(state.local, true);
  assert.ok(state.csrf);

  // Reject missing CSRF on POST
  const noCsrf = await fetch(`${app.origin}/api/shifts`, {
    method: "POST",
    headers: { cookie, "content-type": "application/json" },
    body: JSON.stringify({ demo: true })
  });
  assert.equal(noCsrf.status, 403);

  const headers = {
    cookie,
    origin: app.origin,
    "content-type": "application/json",
    "x-clinic-csrf": state.csrf
  };

  // Public repo branch lookup and inspect
  const branchesRes = await fetch(`${app.origin}/api/github/branches?repo=owner/demo-repo`, { headers: { cookie } });
  assert.equal(branchesRes.status, 200);
  const branchMeta = await branchesRes.json();
  assert.equal(branchMeta.defaultBranch, "main");

  const inspectRes = await fetch(`${app.origin}/api/github/inspect`, {
    method: "POST",
    headers,
    body: JSON.stringify({ repo: "owner/demo-repo", branch: "main" })
  });
  assert.equal(inspectRes.status, 200);
  const inspected = await inspectRes.json();
  assert.equal(inspected.projects[0].files[0], "test/sample.test.mjs");

  // Start a scheduled shift and verify cancel works
  const futureRes = await fetch(`${app.origin}/api/shifts`, {
    method: "POST",
    headers,
    body: JSON.stringify({ demo: true, startAt: Date.now() + 600_000 })
  });
  assert.equal(futureRes.status, 201);
  const scheduled = await futureRes.json();
  assert.equal(scheduled.status, "scheduled");

  const cancelRes = await fetch(`${app.origin}/api/shifts/${scheduled.id}/cancel`, {
    method: "POST",
    headers,
    body: JSON.stringify({})
  });
  assert.equal(cancelRes.status, 200);

  // Start a real showcase demo shift and stream SSE until completed
  const createRes = await fetch(`${app.origin}/api/shifts`, {
    method: "POST",
    headers,
    body: JSON.stringify({ demo: true })
  });
  assert.equal(createRes.status, 201);
  const shift = await createRes.json();

  const sseController = new AbortController();
  const sseRes = await fetch(`${app.origin}/api/shifts/${shift.id}/events`, {
    headers: { cookie },
    signal: sseController.signal
  });
  assert.equal(sseRes.status, 200);
  const reader = sseRes.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  const stages = new Set();
  let completedJob = null;

  try {
    while (!completedJob) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const frames = buffer.split("\n\n");
      buffer = frames.pop();
      for (const frame of frames) {
        const dataLine = frame.split("\n").find((line) => line.startsWith("data: "));
        if (!dataLine) continue;
        const payload = JSON.parse(dataLine.slice(6));
        if (payload.backlog) payload.backlog.forEach((ev) => stages.add(ev.stage));
        if (payload.event) stages.add(payload.event.stage);
        if (payload.job?.status === "completed") completedJob = payload.job;
      }
    }
  } finally {
    sseController.abort();
    await reader.cancel().catch(() => {});
  }

  assert.equal(completedJob.status, "completed");
  assert.ok(stages.has("hunt"));
  assert.ok(stages.has("scout"));
  assert.ok(stages.has("report"));

  const detailRes = await fetch(`${app.origin}/api/shifts/${shift.id}`, { headers: { cookie } });
  const detail = await detailRes.json();
  assert.ok(detail.report.items.length >= 6);
  assert.ok(detail.report.executiveSummary);

  const candidate = detail.report.items.find((item) => item.status === "READY_FOR_APPROVAL");
  assert.ok(candidate, "Expected at least one READY_FOR_APPROVAL showcase candidate");
  assert.ok(candidate.diff && candidate.commitSha);

  // Approve & merge one candidate on the local demo repo
  const approveRes = await fetch(`${app.origin}/api/shifts/${shift.id}/review`, {
    method: "POST",
    headers,
    body: JSON.stringify({ candidate: candidate.id, action: "approve", commitSha: candidate.commitSha })
  });
  assert.equal(approveRes.status, 200);
  const afterApprove = await approveRes.json();
  const merged = afterApprove.report.items.find((item) => item.id === candidate.id);
  assert.equal(merged.status, "APPROVED_MERGED");
  assert.ok(merged.mergeCommit);

  // Discard another candidate if present
  const second = afterApprove.report.items.find((item) => item.status === "READY_FOR_APPROVAL");
  if (second) {
    const discardRes = await fetch(`${app.origin}/api/shifts/${shift.id}/review`, {
      method: "POST",
      headers,
      body: JSON.stringify({ candidate: second.id, action: "discard", commitSha: second.commitSha })
    });
    assert.equal(discardRes.status, 200);
    const afterDiscard = await discardRes.json();
    assert.equal(afterDiscard.report.items.find((item) => item.id === second.id).status, "REVERTED");
  }

  // Verify GitHub App Manifest start returns a form payload when no app is configured
  const ghStart = await fetch(`${app.origin}/api/github/start`, {
    method: "POST",
    headers,
    body: JSON.stringify({})
  });
  assert.equal(ghStart.status, 200);
  const manifestPayload = await ghStart.json();
  assert.match(manifestPayload.url, /^https:\/\/github\.com\/settings\/apps\/new\?state=/);
  assert.equal(manifestPayload.manifest.default_permissions.pull_requests, "write");
  assert.equal(createHash("sha256").update("ok").digest("hex").length, 64);
});
