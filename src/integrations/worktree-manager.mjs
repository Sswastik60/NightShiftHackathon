import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";

const GIT_FIXED_CANDIDATES =
  process.platform === "win32"
    ? ["C:\\Program Files\\Git\\cmd\\git.exe", "C:\\Program Files (x86)\\Git\\cmd\\git.exe"]
    : ["/usr/bin/git", "/usr/local/bin/git", "/bin/git"];

function resolveGitExecutable() {
  for (const candidate of GIT_FIXED_CANDIDATES) {
    if (existsSync(candidate)) return candidate;
  }
  const sep = process.platform === "win32" ? ";" : ":";
  const exeName = process.platform === "win32" ? "git.exe" : "git";
  for (const dir of (process.env.PATH || "").split(sep).filter(Boolean)) {
    const candidate = join(dir, exeName);
    if (existsSync(candidate)) return candidate;
  }
  throw new Error("git executable not found on system");
}

const GIT_BIN = resolveGitExecutable();

function git(cwd, args) {
  return execFileSync(GIT_BIN, args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"]
  }).trimEnd();
}

export function slugifySuite(suitePath) {
  let out = suitePath
    .replaceAll("\\", "-")
    .replaceAll("/", "-")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .toLowerCase();
  while (out.startsWith("-")) out = out.slice(1);
  while (out.endsWith("-")) out = out.slice(0, -1);
  if (out.length > 90 || !out || out.startsWith(".") || out.includes("..")) {
    return "suite-" + createHash("sha256").update(suitePath).digest("hex").slice(0, 20);
  }
  return out;
}

/**
 * Prepare a git-backed target repository. If sourceDir is a template folder without .git
 * (e.g. built-in showcase-target/), materialize an isolated git repo under sandboxDir.
 * @param {{ sourceDir: string, sandboxDir: string, fresh?: boolean }} opts
 * @returns {string}
 */
export function prepareTargetRepository({ sourceDir, sandboxDir, fresh = false }) {
  const hasGit = existsSync(join(sourceDir, ".git"));
  if (hasGit) {
    return resolve(sourceDir);
  }

  const targetDir = resolve(sandboxDir);
  if (fresh && existsSync(targetDir)) {
    rmSync(targetDir, { recursive: true, force: true });
  }
  if (!existsSync(join(targetDir, ".git"))) {
    mkdirSync(targetDir, { recursive: true });
    cpSync(sourceDir, targetDir, {
      recursive: true,
      filter: (src) => !src.includes("node_modules") && !src.includes(".cache")
    });
    git(targetDir, ["init", "-b", "main"]);
    git(targetDir, ["config", "core.autocrlf", "false"]);
    git(targetDir, ["config", "core.hooksPath", ".git/disabled-hooks"]);
    git(targetDir, ["config", "commit.gpgSign", "false"]);
    git(targetDir, ["config", "user.name", "FlakeClinic Bot"]);
    git(targetDir, ["config", "user.email", "flakeclinic@local.invalid"]);
    git(targetDir, ["add", "-f", "-A"]);
    git(targetDir, ["commit", "-m", "chore: baseline target snapshot"]);
  }
  return targetDir;
}

/**
 * Create or resume an isolated git worktree + candidate branch for one flaky suite.
 * Never touches main until human approval.
 * @param {{ repoDir: string, suiteFile: string }} opts
 */
export function ensureCureWorktree({ repoDir, suiteFile }) {
  const slug = slugifySuite(suiteFile);
  const branchName = `flakeclinic/cure-${slug}`;
  const worktreeDir = join(repoDir, ".tmp-worktrees", slug);

  if (existsSync(join(worktreeDir, ".git"))) {
    return { branchName, worktreeDir, reusedExisting: true };
  }

  mkdirSync(join(repoDir, ".tmp-worktrees"), { recursive: true });
  git(repoDir, ["worktree", "prune"]);

  let branchExists = false;
  try {
    git(repoDir, ["rev-parse", "--verify", branchName]);
    branchExists = true;
  } catch {
    branchExists = false;
  }

  if (branchExists) {
    git(repoDir, ["worktree", "add", worktreeDir, branchName]);
  } else {
    git(repoDir, ["worktree", "add", "-b", branchName, worktreeDir, "main"]);
  }
  return { branchName, worktreeDir, reusedExisting: false };
}

/**
 * Capture unified diff (including newly added files) inside a candidate worktree against main.
 * @param {string} worktreeDir
 * @returns {string}
 */
export function getCandidateDiff(worktreeDir) {
  git(worktreeDir, ["add", "-N", "."]);
  const workingDiff = git(worktreeDir, ["diff", "--no-ext-diff", "--no-textconv", "HEAD"]);
  if (workingDiff) return workingDiff;
  return git(worktreeDir, ["diff", "--no-ext-diff", "--no-textconv", "main...HEAD"]);
}

/** Read only the committed, reviewed patch. Never stage mutable workspace files for publication. */
export function candidateChanges(repoDir, item) {
  if (!/^[a-f0-9]{40}$/.test(item.commitSha)) throw new Error("Invalid candidate.");
  const commit = item.commitSha;
  const diff = git(repoDir, ["diff", "--no-ext-diff", "--no-textconv", commit + "^", commit]);
  if (!diff || diff !== item.diff) throw new Error("The saved candidate changed.");
  const names = git(repoDir, ["diff", "--name-only", "-z", commit + "^", commit]).split("\0").filter(Boolean);
  const blob = (ref, file) => execFileSync(GIT_BIN, ["cat-file", "blob", ref + ":" + file], { cwd: repoDir });
  return names.map(path => ({
    path, before: blob(commit + "^", path), content: blob(commit, path).toString("utf8")
  }));
}

/**
 * Commit verified changes on the isolated candidate branch.
 * @param {{ worktreeDir: string, message: string }} opts
 * @returns {string} commit sha
 */
export function commitCandidatePatch({ worktreeDir, message }) {
  git(worktreeDir, ["add", "-A"]);
  const status = git(worktreeDir, ["status", "--porcelain"]);
  if (status) {
    git(worktreeDir, ["commit", "-m", message]);
  }
  return git(worktreeDir, ["rev-parse", "HEAD"]);
}

/**
 * Explicit human approval action: merge candidate branch into target main and clean up worktree.
 * @param {{ repoDir: string, branchName: string, worktreeDir: string }} opts
 */
export function approveAndMergeCandidate({ repoDir, branchName, worktreeDir }) {
  if (existsSync(worktreeDir)) {
    git(repoDir, ["worktree", "remove", "--force", worktreeDir]);
  }
  git(repoDir, ["checkout", "main"]);
  git(repoDir, ["merge", "--no-ff", branchName, "-m", `Merge verified cure: ${branchName}`]);
  git(repoDir, ["branch", "-D", branchName]);
  const mergeCommit = git(repoDir, ["rev-parse", "HEAD"]);
  return { merged: true, mergeCommit, branchName };
}

/**
 * Discard or revert a candidate branch and its isolated worktree cleanly.
 * @param {{ repoDir: string, branchName: string, worktreeDir: string }} opts
 */
export function revertCandidate({ repoDir, branchName, worktreeDir }) {
  if (existsSync(worktreeDir)) {
    git(repoDir, ["worktree", "remove", "--force", worktreeDir]);
  }
  git(repoDir, ["worktree", "prune"]);
  try {
    git(repoDir, ["branch", "-D", branchName]);
  } catch {
    // Branch may already be absent.
  }
  return { reverted: true, branchName };
}
