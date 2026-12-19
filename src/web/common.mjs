import { createHash, randomBytes } from "node:crypto";
import { isAbsolute, relative, resolve, sep } from "node:path";

export class ClinicError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

export function requireThat(condition, message, status) {
  if (!condition) throw new ClinicError(message, status);
}

export function opaqueId() {
  return randomBytes(32).toString("base64url");
}

export function hash(value) {
  return createHash("sha256").update(value).digest("base64url");
}

export function inside(parent, name) {
  const path = resolve(parent, name);
  const rel = relative(parent, path);
  requireThat(rel && rel !== ".." && !rel.startsWith(".." + sep) && !isAbsolute(rel), "Invalid path.");
  return path;
}

export function scrub(value, length = 1200) {
  return String(value ?? "").slice(0, 32_768)
    .replace(/\x1b\[[0-9;]*[mK]/g, "")
    .replace(/-----BEGIN [^-]*PRIVATE KEY-----[\s\S]*?(?:-----END [^-]*PRIVATE KEY-----|$)/g, "[redacted]")
    .replace(/\b(?:gh[opusr]_|github_pat_|sk-|AKIA|AIza)[\w-]{12,}/gi, "[redacted]")
    .replace(/(bearer\s+|(?:secret|password|token|api[_-]?key)\s*["']?\s*[:=]\s*["']?)[^\s"',;]+/gi, "$1[redacted]")
    .slice(0, length);
}

export function safeError(err) {
  return err instanceof ClinicError ? err.message : "The clinic could not finish that operation. Check the server log and retry.";
}
