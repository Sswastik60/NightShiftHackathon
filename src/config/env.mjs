import { existsSync, readFileSync } from "node:fs";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = resolve(HERE, "../..");

/**
 * Load key=value pairs from a .env file into process.env without overwriting existing variables.
 * @param {string} envPath
 */
export function loadDotEnv(envPath = join(REPO_ROOT, ".env")) {
  if (!existsSync(envPath)) return;
  const content = readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

/**
 * Resolve the Tirion executable on PATH or standard Windows/POSIX user install paths.
 * @returns {string}
 */
export function resolveTirionExecutable() {
  if (process.env.TIRION_BIN && existsSync(process.env.TIRION_BIN)) {
    return process.env.TIRION_BIN;
  }
  if (process.platform === "win32") {
    const localAppData = process.env.LOCALAPPDATA || "";
    const candidate = join(localAppData, "Programs", "tirion", "tirion.exe");
    if (candidate && existsSync(candidate)) return candidate;
  } else {
    const home = process.env.HOME || "";
    const candidate = join(home, ".local", "bin", "tirion");
    if (candidate && existsSync(candidate)) return candidate;
  }
  return "tirion";
}

function stripTrailingSlashes(value) {
  let out = String(value || "");
  while (out.endsWith("/")) {
    out = out.slice(0, -1);
  }
  return out;
}

/**
 * Return true if a hostname targets loopback, private LAN, or cloud metadata networks.
 * @param {string} rawHost
 */
export function isBlockedNetworkHost(rawHost) {
  const host = String(rawHost || "").toLowerCase();
  const blockedHosts = new Set([
    "localhost",
    "127.0.0.1",
    "::1",
    "0.0.0.0",
    "metadata.google.internal"
  ]);
  return (
    blockedHosts.has(host) ||
    host.startsWith("169.254.") ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host)
  );
}

/**
 * Validate a local path or URL target, rejecting SSRF / private-network HTTP targets.
 * @param {string} rawTarget
 * @param {string} baseDir
 * @returns {{ kind: "local", path: string } | { kind: "git-url", url: string }}
 */
export function validateTargetInput(rawTarget, baseDir = REPO_ROOT) {
  const input = (rawTarget || "showcase-target").trim();
  if (!input) {
    throw new Error("Target path or URL must not be empty.");
  }
  if (/^https?:\/\//i.test(input)) {
    const parsed = new URL(input);
    const host = parsed.hostname.toLowerCase();
    if (isBlockedNetworkHost(host)) {
      throw new Error(`Blocked private or loopback target URL host: ${host}`);
    }
    return { kind: "git-url", url: parsed.toString() };
  }
  const resolved = isAbsolute(input) ? resolve(input) : resolve(baseDir, input);
  if (!existsSync(resolved)) {
    throw new Error(`Target directory does not exist: ${resolved}`);
  }
  return { kind: "local", path: resolved };
}

/**
 * Load runtime configuration for FlakeClinic.
 * @param {string} rootDir
 */
export function loadConfig(rootDir = REPO_ROOT) {
  loadDotEnv(join(rootDir, ".env"));
  const parsePositiveNumber = (raw, fallback) => {
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : fallback;
  };
  return {
    rootDir,
    sonarRegion: process.env.SONAR_REGION || "eu",
    sonarHostUrl: stripTrailingSlashes(process.env.SONAR_HOST_URL || "https://sonarcloud.io"),
    sonarOrg: process.env.SONAR_ORG || "sswastik60",
    sonarProjectKey: process.env.SONAR_PROJECT_KEY || "Sswastik60_NightShiftHackathon",
    sonarToken: process.env.SONAR_TOKEN || "",
    maxShiftUsd: parsePositiveNumber(process.env.FLAKECLINIC_MAX_SHIFT_USD, 2.5),
    dailyUsdCap: parsePositiveNumber(process.env.FLAKECLINIC_DAILY_USD_CAP, 1.0),
    maxAiShiftsPerHour: Math.max(1, Math.floor(parsePositiveNumber(process.env.FLAKECLINIC_MAX_AI_SHIFTS_PER_HOUR, 2))),
    globalAiShiftsPerHour: Math.max(1, Math.floor(parsePositiveNumber(process.env.FLAKECLINIC_GLOBAL_AI_SHIFTS_PER_HOUR, 6))),
    maxAiFiles: Math.max(1, Math.floor(parsePositiveNumber(process.env.FLAKECLINIC_MAX_AI_FILES, 8))),
    huntRuns: Math.floor(parsePositiveNumber(process.env.FLAKECLINIC_HUNT_RUNS, 20)),
    proofRuns: Math.floor(parsePositiveNumber(process.env.FLAKECLINIC_PROOF_RUNS, 50)),
    tirionBin: resolveTirionExecutable(),
    tirionProvider: process.env.FLAKECLINIC_TIRION_PROVIDER || "google",
    tirionModel: process.env.FLAKECLINIC_TIRION_MODEL || "gemini-3.1-flash-lite",
    tirionFallbackModels: (process.env.FLAKECLINIC_TIRION_FALLBACK_MODELS || "gemini-3.5-flash-lite")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    omegaModel: process.env.FLAKECLINIC_OMEGA_MODEL || "groq:openai/gpt-oss-20b",
    slackWebhookUrl: process.env.SLACK_WEBHOOK_URL || "",
    discordWebhookUrl: process.env.DISCORD_WEBHOOK_URL || ""
  };
}
