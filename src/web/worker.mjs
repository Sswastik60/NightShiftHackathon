import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { buffer } from "node:stream/consumers";
import tar from "tar-stream";
import { ClinicError, inside, requireThat, scrub } from "./common.mjs";
import { allowedPath, isSuite } from "./snapshot.mjs";

const image = "flakeclinic-worker:1";
const limits = [
  "--read-only", "--cap-drop=ALL", "--security-opt=no-new-privileges", "--user=1000:1000",
  "--cpus=1", "--memory=1g", "--memory-swap=1g", "--pids-limit=128", "--ulimit=nofile=2048:2048",
  "--tmpfs=/tmp:rw,nosuid,nodev,size=384m,mode=1777", "--log-driver=none"
];
const commands = {
  node: ["node", "--test", "--test-reporter=tap"],
  jest: ["jest", "--runInBand", "--runTestsByPath"],
  vitest: ["vitest", "run", "--maxWorkers=1"],
  pytest: ["python3", "-m", "pytest", "-q", "-p", "no:cacheprovider"]
};

function docker(args, { input, signal, timeoutMs = 20_000, name } = {}) {
  signal?.throwIfAborted();
  return new Promise((resolve, reject) => {
    const child = spawn("docker", args, { windowsHide: true, stdio: ["pipe", "pipe", "pipe"] });
    let output = "", stopped = false;
    const read = chunk => { output = (output + chunk.toString()).slice(-8192); };
    child.stdout.on("data", read);
    child.stderr.on("data", read);
    child.stdin.on("error", () => {});
    child.stdin.end(input);
    function stop() {
      if (stopped) return;
      stopped = true;
      child.kill("SIGKILL");
      if (name) void docker(["rm", "-f", name]).catch(() => {});
    }
    const timer = setTimeout(stop, timeoutMs);
    signal?.addEventListener("abort", stop, { once: true });
    function finish() {
      clearTimeout(timer);
      signal?.removeEventListener("abort", stop);
    }
    child.once("error", () => {
      finish();
      reject(new ClinicError("Docker is unavailable. Install Docker and build the clinic worker first.", 503));
    });
    child.once("close", code => {
      finish();
      if (signal?.aborted) reject(signal.reason);
      else resolve({ code, output, stopped });
    });
  });
}

export async function checkWorker() {
  const result = await docker(["image", "inspect", "--format", "{{.Os}}", image], { timeoutMs: 6000 });
  requireThat(result.code === 0 && result.output.trim() === "linux",
    "The isolated Linux worker is offline. Start Docker and run npm run worker:build on the clinic server.", 503);
}

async function packFiles(entries) {
  const pack = tar.pack();
  const result = buffer(pack);
  for (const [name, content] of entries) {
    requireThat(allowedPath(name), "Invalid file in the worker snapshot.");
    pack.entry({ name, type: "file", mode: 0o600 }, content);
  }
  pack.finalize();
  return result;
}

async function packRepo(dir) {
  const entries = [];
  async function visit(prefix) {
    for (const entry of await readdir(join(dir, prefix), { withFileTypes: true })) {
      const name = prefix + entry.name;
      if (!allowedPath(name)) continue;
      if (entry.isDirectory()) await visit(name + "/");
      if (entry.isFile()) entries.push([name, await readFile(inside(dir, name))]);
    }
  }
  await visit("");
  return packFiles(entries);
}

async function optional(dir, name) {
  try { return await readFile(join(dir, name), "utf8"); }
  catch (err) { if (err.code !== "ENOENT") throw err; return ""; }
}

// Only dependency metadata enters the networked installer. A separate, fresh
// offline container gets the source, a read-only package volume and no tokens.
export async function dependencyPlan(dir, runner) {
  if (runner === "pytest") {
    const source = await optional(dir, "requirements.txt");
    const packages = source.split(/\r?\n/).map(line => line.split("#")[0].trim()).filter(Boolean);
    requireThat(packages.every(line => /^[a-z0-9][a-z0-9_.-]*(?:\[[a-z0-9_,.-]+\])?(?:\s*(?:~=|!=|==|>=|<=|>|<)\s*[a-z0-9.*+!-]+(?:\s*,\s*(?:~=|!=|==|>=|<=|>|<)\s*[a-z0-9.*+!-]+)*)?$/i.test(line)),
      "Only package names and version ranges from PyPI are supported in requirements.txt.");
    if (!packages.length) return null;
    return {
      entries: [["requirements.txt", packages.join("\n")]],
      command: "python3 -m pip install --no-cache-dir --no-input --disable-pip-version-check --only-binary=:all: --target=/work/python -r requirements.txt"
    };
  }
  let manifest, lock;
  try {
    manifest = JSON.parse(await optional(dir, "package.json") || "{}");
    lock = JSON.parse(await optional(dir, "package-lock.json") || "null");
  } catch { throw new ClinicError("The selected project has invalid npm metadata."); }
  const deps = { ...manifest.dependencies, ...manifest.devDependencies };
  if (runner !== "node") requireThat(Object.hasOwn(deps, runner), "The chosen framework is missing from this project's package.json.");
  if (!Object.keys(deps).length) return null;
  const supported = /^[a-zA-Z0-9.*~^|<>=+ -]+$/;
  requireThat(Object.entries(deps).every(([name, v]) =>
    /^(?:@[a-z0-9._-]+\/)?[a-z0-9][a-z0-9._-]*$/i.test(name) && typeof v === "string" && supported.test(v)),
    "The isolated worker supports public npm packages with registry versions. Git, local and workspace dependencies require a separate runner.");
  const entries = [["package.json", JSON.stringify({
    private: true, dependencies: manifest.dependencies, devDependencies: manifest.devDependencies
  })]];
  if (lock) {
    requireThat(lock.packages && lock.lockfileVersion >= 2, "Use an npm v2 or v3 lockfile.");
    const packages = {};
    for (const [key, value] of Object.entries(lock.packages)) {
      if (!key) continue;
      requireThat(key.startsWith("node_modules/") && !/(?:^|\/)\.{1,2}(?:\/|$)|\\/.test(key) &&
        !value.link && /^https:\/\/registry\.npmjs\.org\/[a-z0-9._@%+~/-]+$/i.test(value.resolved || "") &&
        /^(?:sha512|sha256|sha1)-/.test(value.integrity || ""),
        "The lockfile must use verifiable packages from the public npm registry.");
      packages[key] = value;
    }
    packages[""] = JSON.parse(entries[0][1]);
    entries.push(["package-lock.json", JSON.stringify({ lockfileVersion: 3, packages })]);
  }
  return { entries, command: "npm " + (lock ? "ci" : "install") + " --ignore-scripts --no-audit --no-fund --no-update-notifier --registry=https://registry.npmjs.org/" };
}

export async function createWorker({ source, project, signal, progress }) {
  await checkWorker();
  requireThat(Object.hasOwn(commands, project.runner), "Choose Node, Jest, Vitest or pytest.");
  const workdir = project.dir ? inside(source, project.dir) : source;
  const plan = await dependencyPlan(workdir, project.runner);
  const volume = "fc-" + randomUUID();
  const mount = "--mount=type=volume,source=" + volume + ",target=/work";
  let volumeCreated = false;
  async function dispose() {
    if (volumeCreated) {
      await docker(["volume", "rm", volume]).catch(() => {});
      volumeCreated = false;
    }
  }

  if (plan) {
    progress?.("install", { runner: project.runner });
    const created = await docker(["volume", "create", "--label=flakeclinic.temp=true", volume], { signal });
    requireThat(created.code === 0, "Could not create an isolated dependency volume.", 503);
    volumeCreated = true;
    const name = volume + "-install";
    try {
      const installCmd = plan.command + (project.runner === "vitest" ? " && mkdir -p /work/node_modules/.vite-temp /work/node_modules/.vite" : "");
      const built = await docker([
        "run", "-i", "--rm", "--name", name, ...limits, mount, "-w", "/work",
        image, "timeout", "-k", "5", "180", "sh", "-ec", "tar -xf - && " + installCmd
      ], { input: await packFiles(plan.entries), timeoutMs: 195_000, name, signal });
      requireThat(built.code === 0, "Dependency setup failed. " + scrub(built.output.slice(-600)));
    } catch (err) {
      await dispose();
      throw err;
    }
  }

  let lastDir, archive;
  async function runIteration({ targetDir, testFile, iteration }) {
    signal?.throwIfAborted();
    requireThat(project.files.includes(testFile) && testFile.startsWith(project.dir) &&
      isSuite(testFile) && allowedPath(testFile), "Test file was not in the approved project.");
    if (targetDir !== lastDir) {
      archive = await packRepo(targetDir);
      lastDir = targetDir;
    }
    const name = volume + "-" + randomUUID().slice(0, 12);
    const started = Date.now();
    const command = commands[project.runner];
    const result = await docker([
      "run", "-i", "--rm", "--name", name, ...limits, "--network=none",
      ...(plan ? [mount + ",readonly"] : []),
      ...(plan && project.runner === "vitest" ? [
        "--tmpfs=/work/node_modules/.vite-temp:rw,nosuid,nodev,size=32m,uid=1000,gid=1000,mode=0700",
        "--tmpfs=/work/node_modules/.vite:rw,nosuid,nodev,size=32m,uid=1000,gid=1000,mode=0700"
      ] : []),
      "--tmpfs=/work/project:rw,nosuid,nodev,size=384m,uid=1000,gid=1000,mode=0700",
      "-e", "FLAKECLINIC_STRESS_ITERATION=" + iteration,
      image, "timeout", "-k", "2", "35", "sh", "-ec",
      'tar -xf - && cd "$1" && shift && exec "$@"', "worker", "./" + project.dir,
      ...command, "./" + testFile.slice(project.dir.length)
    ], { name, input: archive, signal, timeoutMs: 50_000 });
    requireThat(!result.stopped && ![125, 126, 127, 137].includes(result.code),
      "The worker could not execute this suite. " + scrub(result.output.slice(-450)), 503);
    const empty = project.runner === "node" && /# tests 0(?:\r?\n|$)/.test(result.output);
    const ok = result.code === 0 && !empty;
    const excerpt = empty ? "Node did not collect any test cases." : result.code === 124 ? "Suite timed out after 35 seconds." : result.output.slice(-1800);
    return { ok, durationMs: Date.now() - started, excerpt: ok ? "" : scrub(excerpt, 1800) };
  }
  return { runIteration, dispose };
}
