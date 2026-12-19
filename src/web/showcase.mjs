import { readFile, writeFile } from "node:fs/promises";
import { inside } from "./common.mjs";

// These recipes are exclusively for the bundled teaching project. They are
// never selected by the name of an imported repository or external test file.
const recipes = {
  "batch-order": {
    category: "Completion order",
    cause: "Handlers push into a shared array as they finish, so the fastest item appears first.",
    strategy: "Use Promise.all's input ordering while keeping handlers concurrent.",
    edits: {
      "src/batch-order.mjs": () => [
        "export async function processBatch(items, handler) {",
        "  return Promise.all(items.map(async item => handler(item)));",
        "}", ""
      ].join("\n")
    }
  },
  "cache-store": {
    category: "Shared state",
    cause: "Two independent test sessions write the same key in the same cache file.",
    strategy: "Give each test session its own cache path and preserve both concurrent assertions.",
    edits: {
      "test/cache-store.test.mjs": source => source
        .replace("new FileCache()", 'new FileCache(".cache/session-a.json")')
        .replace("new FileCache()", 'new FileCache(".cache/session-b.json")')
    }
  },
  "event-buffer": {
    category: "Unawaited writes",
    cause: "Parallel flushes can finish out of order, and the test checks results after a fixed delay.",
    strategy: "Serialize flushes and return a promise the test can await.",
    edits: {
      "src/event-buffer.mjs": source => source.replace(/    \/\/ Fire-and-forget.*\r?\n    this.inFlight = this.flush\(\);/,
        "    this.inFlight = (this.inFlight ?? Promise.resolve()).then(() => this.flush());\n    return this.inFlight;"),
      "test/event-buffer.test.mjs": source => source
        .replace(/  \/\/ Flaky:.*\r?\n/, "")
        .replace('  buffer.push("job-2");', '  await buffer.push("job-2");')
        .replace(/  await new Promise\(\(r\) => setTimeout\(r, 8\)\);\r?\n/, "")
    }
  },
  "port-probe": {
    category: "Port collision",
    cause: "Overlapping health servers compete for port 45123 while another server may still own it.",
    strategy: "Ask the OS to assign a free port for each server and use the actual bound address.",
    edits: {
      "test/port-probe.test.mjs": source => source.replace(/  \/\/ Flaky:.*\r?\n/, "").replaceAll("port: 45123", "port: 0")
    }
  },
  "token-bucket": {
    category: "Wall-clock jitter",
    cause: "The timer sometimes wakes before a full refill interval has elapsed.",
    strategy: "Inject a controllable clock and advance it exactly one refill interval.",
    edits: {
      "test/token-bucket.test.mjs": source => source.replace(/  \/\/ Flaky:[\s\S]*?  assert\.equal/, [
        "  let now = 0;",
        "  const bucket = new TokenBucket({ capacity: 3, refillIntervalMs: 25, now: () => now });",
        "  now += 25;",
        "  assert.equal"
      ].join("\n"))
    }
  }
};

export async function guidedRepair({ role, suite, workDir }) {
  const name = suite.testFile.match(/^test\/([\w-]+)\.test\.mjs$/)?.[1];
  const recipe = recipes[name];
  if (!recipe) return { ok: false, error: "No bundled repair exists for this test." };
  if (role === "diagnose") {
    return { ok: true, finalText: JSON.stringify({
      rootCauseCategory: recipe.category, summary: recipe.cause, fixStrategy: recipe.strategy,
      targetFiles: Object.keys(recipe.edits), isDeterministicAppBug: false, safeToAutoFix: true
    }) };
  }
  for (const [file, edit] of Object.entries(recipe.edits)) {
    const path = inside(workDir, file);
    const source = await readFile(path, "utf8");
    const next = edit(source);
    if (source === next) return { ok: false, error: "The sample changed. No matching repair was found." };
    await writeFile(path, next);
  }
  return { ok: true };
}
