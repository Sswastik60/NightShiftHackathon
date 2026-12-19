import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { Transform, Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createGunzip } from "node:zlib";
import tar from "tar-stream";
import { ClinicError, inside, requireThat } from "./common.mjs";

// GitHub archives have a wrapper directory. Never honor links, ownership, modes,
// configuration files or paths that can escape the new, private staging folder.
const skip = /(?:^|\/)(?:\.git|\.tmp-worktrees|\.targets|\.flakeclinic|\.omega|\.tirion|node_modules|__pycache__|\.venv|venv|coverage|\.pytest_cache|\.env(?:\..*)?|\.npmrc|\.pypirc|\.netrc|\.git(?:attributes|config|modules)|[^/]+\.(?:pem|key|pfx|p12))(?:\/|$)/i;
const reserved = /^(?:aux|con|prn|nul|com[0-9]|lpt[0-9]|git~\d)(?:\.|$)/i;
const MiB = 1024 * 1024;

export function allowedPath(path) {
  if (typeof path !== "string" || !path || path.length > 300 || /[\\\0-\x1f\x7f<>:"|?*]/.test(path)) return false;
  return !path.split("/").some(part => !part || /[. ]$/.test(part) || reserved.test(part)) && !skip.test(path);
}

export function isSuite(file) {
  return /(?:\.(?:spec|test)\.[mc]?[jt]sx?$|(?:^|\/)(?:test_[^/]+|[^/]+_test)\.py$|(?:^|\/)(?:test|__tests__)\/(?!.*\.d\.ts$)[^/]+\.[cm]?[jt]sx?$)/i.test(file);
}

function byteLimit(limit) {
  let bytes = 0;
  return new Transform({
    transform(chunk, _encoding, done) {
      bytes += chunk.length;
      done(bytes > limit ? new ClinicError("This repository exceeds the archive size limit.") : null, chunk);
    }
  });
}

export async function extractSnapshot(stream, folder, signal) {
  const stage = inside(folder, "download");
  const target = inside(folder, "source");
  await rm(stage, { recursive: true, force: true });
  await mkdir(stage, { recursive: true, mode: 0o700 });
  const unpack = tar.extract();
  const files = new Set();
  let skipped = 0, count = 0, root;
  unpack.on("entry", (header, body, next) => {
    async function save() {
      requireThat(++count <= 25_000, "This repository has over 25,000 archive entries.");
      const [prefix, ...rest] = header.name.split("/");
      root ??= prefix;
      requireThat(root && prefix === root && root !== "." && root !== "..", "Invalid archive root.");
      const name = rest.join("/");
      if (header.type !== "file" || !allowedPath(name)) {
        if (header.type !== "directory") skipped++;
        body.resume();
        return;
      }
      requireThat(header.size <= 12 * MiB, "A repository file exceeds the 12 MB worker limit.");
      const key = name.toLowerCase();
      requireThat(!files.has(key), "The archive includes duplicate or case-colliding paths.");
      files.add(key);
      const path = inside(stage, name);
      await mkdir(dirname(path), { recursive: true, mode: 0o700 });
      const chunks = [];
      for await (const chunk of body) chunks.push(chunk);
      await writeFile(path, Buffer.concat(chunks), { flag: "wx", mode: 0o600 });
    }
    save().then(() => next(), err => next(err));
  });
  try {
    await pipeline(stream instanceof Readable ? stream : Readable.fromWeb(stream),
      byteLimit(48 * MiB), createGunzip(), byteLimit(100 * MiB), unpack, { signal });
    requireThat(files.size, "The archive contained no usable files.");
    await rename(stage, target);
    return { files: files.size, skipped };
  } catch (err) {
    await rm(stage, { recursive: true, force: true });
    if (err instanceof ClinicError || signal?.aborted) throw err;
    throw new ClinicError("Could not unpack the GitHub archive. Check the branch and repository size.");
  }
}

// Match the nearest project's actual test framework, including mixed-language
// repositories. Commands from package scripts are never executed on the host.
export function discoverProjects(paths, manifests = {}) {
  const known = new Set(paths);
  const projects = new Map();
  for (const file of paths) {
    if (!allowedPath(file) || !isSuite(file) || /(?:^|\/)(?:dist|build|vendor|out)\//.test(file)) continue;
    const python = file.endsWith(".py");
    const segments = file.split("/").slice(0, -1);
    const markers = python ? ["pyproject.toml", "pytest.ini", "requirements.txt", "setup.py"] : ["package.json"];
    let dir = "";
    while (segments.length) {
      const possible = segments.join("/") + "/";
      if (markers.some(name => known.has(possible + name))) {
        dir = possible;
        break;
      }
      segments.pop();
    }
    const key = (python ? "py:" : "js:") + dir;
    if (!projects.has(key)) {
      const manifest = manifests[dir + "package.json"] || {};
      const deps = { ...manifest.dependencies, ...manifest.devDependencies };
      const script = String(manifest.scripts?.test || "");
      const runner = python ? "pytest"
        : /\bvitest\b/.test(script) ? "vitest"
        : /\bjest\b/.test(script) ? "jest"
        : /\bnode\b.*--test/.test(script) ? "node"
        : deps.vitest ? "vitest" : deps.jest ? "jest"
        : /\b(?:mocha|ava|playwright|cypress|tape|bun|deno)\b/.test(script) ? "unsupported" : "node";
      projects.set(key, { key, dir, runner, files: [] });
    }
    projects.get(key).files.push(file);
  }
  return [...projects.values()].map(project => ({ ...project, files: project.files.sort() }))
    .sort((a, b) => b.files.length - a.files.length);
}
