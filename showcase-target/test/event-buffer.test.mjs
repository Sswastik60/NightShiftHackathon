import test from "node:test";
import assert from "node:assert/strict";
import { EventBuffer } from "../src/event-buffer.mjs";

test("EventBuffer flushes pushed events asynchronously", async () => {
  // Flaky: sink resolves after variable delay while test waits a fixed short tick.
  const buffer = new EventBuffer(async (item) => {
    await new Promise((r) => setTimeout(r, Math.floor(Math.random() * 16)));
    return item.toUpperCase();
  });

  buffer.push("job-1");
  buffer.push("job-2");
  await new Promise((r) => setTimeout(r, 8));
  assert.deepEqual(buffer.flushed, ["JOB-1", "JOB-2"]);
});
