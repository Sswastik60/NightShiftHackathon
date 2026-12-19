const PROTECTED_PATTERNS = [
  /^\.env($|\.)/i,
  /^\.git\//i,
  /^sonar-project\.properties$/i,
  /^package-lock\.json$/i
];

const BANNED_TEST_CHEATS = [
  { regex: /\b(?:pytest\.(?:mark\.)?(?:skip(?:if)?|xfail)|unittest\.(?:skip(?:If|Unless)?|expectedFailure)|(?:x|f)(?:it|describe)|xtest)\b/, label: "Added skipped, focused or expected-failure test" },
  { regex: /\b(?:test|it|describe)\.(?:todo|skipIf|runIf|fails)\b/, label: "Added test bypass" },
  { regex: /\b(?:it|test|describe)\.skip\s*\(/, label: "Added .skip() to bypass a test" },
  { regex: /\b(?:it|test|describe)\.only\s*\(/, label: "Added .only() narrowing test execution" },
  { regex: /\{\s*(?:skip|only|todo)\s*:\s*true/, label: "Added skip/only/todo option to test" },
  { regex: /\bprocess\.exit\s*\(\s*0\s*\)/, label: "Added process.exit(0) shortcut" }
];

const SUSPICIOUS_SLEEP_REGEX = /\b(?:setTimeout|setInterval|sleep)\s*\(/;
const ASSERTION_CALL_REGEX = /\b(?:assert(?:\.\w+)?|expect|self\.assert\w+)\s*\(|\bassert\s+\S/;

function stripLineComment(code) {
  const commentIdx = code.indexOf("//");
  return (commentIdx >= 0 ? code.slice(0, commentIdx) : code).trim();
}

function isTestFilePath(filePath) {
  const normalized = filePath.replaceAll("\\", "/").toLowerCase();
  if (normalized.startsWith("test/") || normalized.includes("/test/")) {
    return true;
  }
  return /(?:^|\/)(?:tests|__tests__)\//.test(normalized)
    || /\.(test|spec)\.[cm]?[jt]sx?$/.test(normalized)
    || /(?:^|\/)test_.*\.py$|_test\.py$/.test(normalized);
}

function isProtectedPath(filePath) {
  const normalized = filePath.replaceAll("\\", "/");
  return PROTECTED_PATTERNS.some((re) => re.test(normalized));
}

/**
 * Analyze a unified git diff against FlakeClinic safety invariants before verification.
 * @param {string} diffText
 * @param {{ maxFilesChanged?: number, maxLinesChanged?: number, allowTestSleep?: boolean }} [options]
 */
export function inspectCandidateDiff(diffText, options = {}) {
  const { maxFilesChanged = 6, maxLinesChanged = 220, allowTestSleep = false } = options;
  const violations = [];
  const changedFiles = new Set();

  let currentFile = "";
  let linesAdded = 0;
  let linesRemoved = 0;
  let addedAssertions = 0;
  let removedAssertions = 0;

  for (const line of (diffText || "").split(/\r?\n/)) {
    if (line.startsWith("+++ b/")) {
      currentFile = line.slice(6).trim();
      if (currentFile && currentFile !== "/dev/null") {
        changedFiles.add(currentFile);
        if (isProtectedPath(currentFile)) {
          violations.push(`Modified protected file: ${currentFile}`);
        }
      }
      continue;
    }

    if (line.startsWith("--- ") || line.startsWith("@@")) continue;

    if (line.startsWith("+")) {
      const code = stripLineComment(line.slice(1));
      linesAdded += 1;
      if (!code) continue;

      for (const cheat of BANNED_TEST_CHEATS) {
        if (cheat.regex.test(code)) {
          violations.push(`${cheat.label} in ${currentFile || "diff"}`);
        }
      }
      if (!allowTestSleep && isTestFilePath(currentFile) && SUSPICIOUS_SLEEP_REGEX.test(code)) {
        violations.push(`Added timer/sleep call in test file (${currentFile}); fix the race instead of padding waits`);
      }
      if (ASSERTION_CALL_REGEX.test(code)) {
        addedAssertions += 1;
      }
    } else if (line.startsWith("-")) {
      const code = stripLineComment(line.slice(1));
      linesRemoved += 1;
      if (code && ASSERTION_CALL_REGEX.test(code)) {
        removedAssertions += 1;
      }
    }
  }

  if (changedFiles.size === 0) {
    violations.push("No file modifications produced by Surgeon.");
  }
  if (changedFiles.size > maxFilesChanged) {
    violations.push(`Blast-radius limit exceeded: ${changedFiles.size} files modified (max ${maxFilesChanged}).`);
  }
  if (linesAdded + linesRemoved > maxLinesChanged) {
    violations.push(
      `Diff size limit exceeded: ${linesAdded + linesRemoved} changed lines (max ${maxLinesChanged}).`
    );
  }
  if (removedAssertions > addedAssertions) {
    violations.push(
      `Assertion count dropped (${removedAssertions} removed vs ${addedAssertions} added) — weakened tests are forbidden.`
    );
  }

  const uniqueViolations = [...new Set(violations)];
  return {
    allowed: uniqueViolations.length === 0,
    violations: uniqueViolations,
    stats: {
      filesChanged: changedFiles.size,
      changedFiles: [...changedFiles],
      linesAdded,
      linesRemoved,
      addedAssertions,
      removedAssertions
    }
  };
}
