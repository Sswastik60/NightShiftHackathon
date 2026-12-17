import test from "node:test";
import assert from "node:assert/strict";
import { startHealthServer } from "../src/port-probe.mjs";

test("Health server A responds 200 on /health", async () => {
  const srv = await startHealthServer({ port: 45123, service: "alpha" });
  try {
    const res = await fetch(`http://127.0.0.1:${srv.port}/health`);
    const body = await res.json();
    assert.equal(body.ok, true);
  } finally {
    await srv.close();
  }
});

test("Health server B avoids port collision during overlapping startup", async () => {
  // Flaky: beta-1 holds hardcoded port 45123 for a jittered window while beta-2 starts after 8ms.
  const holdMs = 2 + Math.floor(Math.random() * 14);
  const workerA = (async () => {
    const srv = await startHealthServer({ port: 45123, service: "beta-1" });
    try {
      await new Promise((r) => setTimeout(r, holdMs));
      return srv.port;
    } finally {
      await srv.close();
    }
  })();

  const workerB = (async () => {
    await new Promise((r) => setTimeout(r, 8));
    const srv = await startHealthServer({ port: 45123, service: "beta-2" });
    try {
      return srv.port;
    } finally {
      await srv.close();
    }
  })();

  const [portA, portB] = await Promise.all([workerA, workerB]);
  assert.ok(portA > 0 && portB > 0);
});
