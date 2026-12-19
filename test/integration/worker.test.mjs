import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createWorker } from "../../src/web/worker.mjs";

for (const [runner, code, version] of [
  ["node", [
    'import test from "node:test"; import assert from "node:assert/strict";',
    'import os from "node:os"; import fs from "node:fs";',
    'test("private network and filesystem", () => {',
    'assert.deepEqual(Object.keys(os.networkInterfaces()), ["lo"]);',
    'assert.equal(process.env.GITHUB_TOKEN, undefined);',
    'assert.equal(fs.existsSync(".env"), false);',
    'assert.equal(fs.existsSync("leak"), false); fs.writeFileSync("leak", "test");',
    'assert.equal(process.getuid(), 1000); });'
  ].join("\n")],
  ["pytest", 'import os\ndef test_process():\n    assert os.getuid() == 1000\n    assert os.getenv("FLAKECLINIC_STRESS_ITERATION") == "1"\n'],
  ["vitest", 'import { test, expect } from "vitest"; test("adds", () => expect(1 + 2).toBe(3));', "3.2.6"],
  ["jest", 'test("adds", () => expect(1 + 2).toBe(3));', "30.2.0"]
]) {
  test("isolated " + runner + " test file", { timeout: 240_000 }, async t => {
    const dir = await mkdtemp(join(tmpdir(), "fc-" + runner + "-"));
    const file = runner === "pytest" ? "test_project.py" : "unit.test." + (runner === "node" ? "mjs" : "js");
    t.after(() => rm(dir, { recursive: true, force: true }));
    await writeFile(join(dir, file), code);
    await writeFile(join(dir, ".env"), "EXAMPLE=unavailable");
    if (version) await writeFile(join(dir, "package.json"), JSON.stringify({
      devDependencies: { [runner]: version },
      scripts: { postinstall: "exit 1" }
    }));
    const worker = await createWorker({ source: dir, project: { runner, dir: "", files: [file] }, signal: t.signal });
    t.after(worker.dispose);
    const run = () => worker.runIteration({ targetDir: dir, testFile: file, iteration: 1 });
    const result = await run();
    assert.equal(result.ok, true, result.excerpt);
    if (runner === "node") assert.equal((await run()).ok, true);
  });
}
