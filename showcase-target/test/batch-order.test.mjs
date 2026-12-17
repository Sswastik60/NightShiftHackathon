import test from "node:test";
import assert from "node:assert/strict";
import { processBatch } from "../src/batch-order.mjs";

test("processBatch preserves input item order across async workers", async () => {
  // Flaky: workers take random 1-12ms and push into shared results array on finish.
  const out = await processBatch(["alpha", "beta", "gamma"], async (item) => {
    await new Promise((r) => setTimeout(r, 1 + Math.floor(Math.random() * 12)));
    return item.toUpperCase();
  });
  assert.deepEqual(out, ["ALPHA", "BETA", "GAMMA"]);
});
