import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const LOCAL_SONAR_RULES = [
  { id: "js:S1523", regex: /\beval\s*\(|new\s+Function\s*\(/, severity: "CRITICAL", message: "Dynamic code execution (eval / new Function)" },
  { id: "js:S4721", regex: /\bexecSync\s*\(|\bexec\s*\(/, severity: "MAJOR", message: "Shell-interpolated command execution; prefer execFile/spawn without shell" },
  { id: "js:S2068", regex: /(?:api[_-]?key|secret|password|token)\s*[:=]\s*["'][A-Za-z0-9_\-]{12,}["']/i, severity: "BLOCKER", message: "Possible hardcoded credential literal" },
  { id: "js:S108", regex: /\bcatch\s{0,8}(?:\([^)]{0,64}\))?\s{0,8}\{\s{0,8}\}/, severity: "MINOR", message: "Empty catch block swallows errors silently" },
  { id: "js:S1128", regex: /(?:^|[;{}])\s*debugger\s*;?/, severity: "MAJOR", message: "Leftover debug breakpoint statement" }
];

function buildAuthHeader(token) {
  if (!token) return {};
  const encoded = Buffer.from(`${token}:`, "utf8").toString("base64");
  return { Authorization: `Basic ${encoded}` };
}

async function fetchJson(url, token) {
  const res = await fetch(url, {
    headers: {
      Accept: "application/json",
      ...buildAuthHeader(token)
    },
    signal: AbortSignal.timeout(10_000)
  });
  if (!res.ok) {
    throw new Error(`SonarQube API HTTP ${res.status} on ${url}`);
  }
  return res.json();
}

/**
 * Query SonarQube Cloud REST API for Quality Gate status, metrics, and open issues on main.
 * @param {{ hostUrl: string, projectKey: string, token?: string }} opts
 */
export async function fetchSonarCloudSnapshot({ hostUrl, projectKey, token = "" }) {
  let base = hostUrl;
  while (base.endsWith("/")) {
    base = base.slice(0, -1);
  }
  const key = encodeURIComponent(projectKey);

  try {
    const [gateData, issuesData, measuresData] = await Promise.all([
      fetchJson(`${base}/api/qualitygates/project_status?projectKey=${key}`, token),
      fetchJson(`${base}/api/issues/search?componentKeys=${key}&resolved=false&ps=25`, token),
      fetchJson(
        `${base}/api/measures/component?component=${key}&metricKeys=bugs,vulnerabilities,code_smells,security_hotspots,coverage,duplicated_lines_density`,
        token
      )
    ]);

    const measures = {};
    for (const m of measuresData?.component?.measures || []) {
      measures[m.metric] = m.value;
    }

    const rawStatus = gateData?.projectStatus?.status || "NONE";
    return {
      reachable: true,
      projectKey,
      qualityGateStatus: rawStatus,
      passed: rawStatus === "OK",
      conditions: gateData?.projectStatus?.conditions || [],
      openIssueCount: Number(issuesData?.total || 0),
      openIssues: (issuesData?.issues || []).slice(0, 10).map((issue) => ({
        key: issue.key,
        rule: issue.rule,
        severity: issue.severity,
        type: issue.type,
        component: issue.component,
        line: issue.line || null,
        message: issue.message
      })),
      measures,
      checkedAt: new Date().toISOString(),
      syncNote:
        rawStatus === "NONE"
          ? "SonarQube Cloud awaits first scanned source code push on main."
          : "Live SonarQube Cloud Quality Gate snapshot (async analysis settles after push to main)."
    };
  } catch (err) {
    return {
      reachable: false,
      projectKey,
      qualityGateStatus: "UNAVAILABLE",
      passed: false,
      conditions: [],
      openIssueCount: 0,
      openIssues: [],
      measures: {},
      checkedAt: new Date().toISOString(),
      error: err.message,
      syncNote: "SonarQube Cloud unreachable right now; local static Sonar-rule gate remains enforced."
    };
  }
}

/**
 * Run local syntax and Sonar-aligned static security/hygiene checks on candidate modified files
 * before merging into main (since SonarCloud Free plan analyzes default branch main).
 * @param {{ worktreeDir: string, files: string[] }} opts
 */
export function runLocalSonarPreGate({ worktreeDir, files }) {
  const findings = [];
  for (const rel of files) {
    if (!/\.(mjs|js|cjs|ts)$/i.test(rel)) continue;
    const abs = join(worktreeDir, rel);
    try {
      execFileSync(process.execPath, ["--check", abs], { stdio: "pipe" });
    } catch (err) {
      findings.push({
        file: rel,
        rule: "js:syntax",
        severity: "BLOCKER",
        message: `Syntax check failed: ${err.stderr?.toString("utf8").trim() || err.message}`
      });
      continue;
    }

    const source = readFileSync(abs, "utf8");
    const lines = source.split(/\r?\n/);
    lines.forEach((line, idx) => {
      if (/^\s*\/\//.test(line)) return;
      for (const rule of LOCAL_SONAR_RULES) {
        if (rule.regex.test(line)) {
          findings.push({
            file: rel,
            line: idx + 1,
            rule: rule.id,
            severity: rule.severity,
            message: rule.message
          });
        }
      }
    });
  }

  return {
    passed: findings.length === 0,
    checkedFiles: files.length,
    findings
  };
}
