import test from "node:test";
import assert from "node:assert/strict";
import { rmSync } from "node:fs";
import { FileCache } from "../src/cache-store.mjs";

test("FileCache handles concurrent session writes without collision", { concurrency: true }, async (t) => {
  t.after(() => {
    rmSync(".cache", { recursive: true, force: true });
  });

  await Promise.all([
    t.test("session A", async () => {
      await new Promise((r) => setTimeout(r, Math.floor(Math.random() * 18)));
      const cache = new FileCache();
      cache.set("activeUser", "alice");
      await new Promise((r) => setTimeout(r, 6));
      assert.equal(cache.get("activeUser"), "alice");
    }),
    t.test("session B", async () => {
      await new Promise((r) => setTimeout(r, Math.floor(Math.random() * 18)));
      const cache = new FileCache();
      cache.set("activeUser", "bob");
      await new Promise((r) => setTimeout(r, 6));
      assert.equal(cache.get("activeUser"), "bob");
    })
  ]);
});
