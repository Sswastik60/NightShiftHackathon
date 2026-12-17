import test from "node:test";
import assert from "node:assert/strict";
import { TokenBucket } from "../src/token-bucket.mjs";

test("TokenBucket refills 1 token after refill interval", async () => {
  // Flaky: wall-clock setTimeout jitter straddles the 25ms refill threshold (~50% failure rate).
  const bucket = new TokenBucket({ capacity: 3, refillIntervalMs: 25 });
  const jitterMs = 18 + Math.floor(Math.random() * 14);
  await new Promise((r) => setTimeout(r, jitterMs));
  assert.equal(bucket.take(), true);
});
