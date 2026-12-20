import { useRef, useState } from "react";
import { motion } from "framer-motion";
import { Icon } from "./shared.jsx";
import { outcomes, readReport } from "./report.mjs";

export function Report({
  report,
  isExample,
  shifts = [],
  selectedShiftId = null,
  onSelectShift,
  onReport,
  onOpenSuite,
  onOpenAgents
}) {
  const input = useRef(null);
  const [error, setError] = useState("");
  const date = report.completed.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric"
  });
  const completedShifts = shifts.filter(s => s.status === "completed");

  async function importFile(event) {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    setError("");
    try {
      if (file.size > 5 * 1024 * 1024) throw new Error("Choose a report smaller than 5 MB.");
      onReport(readReport(JSON.parse(await file.text())));
    } catch (err) {
      setError(
        err instanceof SyntaxError
          ? "This file isn’t valid JSON. Choose a morning-report.json file."
          : err.message
      );
    }
  }

  const curePct = report.flaky > 0 ? `${Math.round((report.fixes / report.flaky) * 100)}%` : "100%";

  return (
    <motion.main
      className="doc-page"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: "easeOut" }}
      aria-labelledby="report-title"
    >
      <div className="doc-back-row">
        <button type="button" className="quiet-link" onClick={onOpenAgents}>
          <Icon name="back" size={14} /> View 3D Agents
        </button>
        <span className="status-pill" data-tone={report.fixes > 0 ? "green" : "blue"}>
          <span className="live-dot" />
          {report.isServer ? (report.demo ? "Sample Shift" : "Live Shift") : isExample ? "Recorded Showcase" : "Local JSON"}
        </span>
      </div>

      {/* Wide beveled optical-glass hero summary */}
      <article
        className="optical-slab optical-hero"
        style={{
          "--prism-a": "#2fb5a5",
          "--prism-b": "#4fd18b",
          "--prism-c": "#ff6f59"
        }}
      >
        <div className="optical-hero-inner hero-grid is-single">
          <div className="hero-corner-row">
            <span>
              {report.isServer
                ? `${report.repo} · ${report.branch}`
                : isExample
                  ? "Recorded shift"
                  : "Local report"}
            </span>
            <time dateTime={report.completed.toISOString()}>{date}</time>
          </div>

          {completedShifts.length > 0 && (
            <div className="shift-switcher" aria-label="Switch shift report">
              {completedShifts.slice(0, 5).map(s => (
                <button
                  key={s.id}
                  type="button"
                  className={selectedShiftId === s.id ? "shift-chip is-selected" : "shift-chip"}
                  onClick={() => onSelectShift?.(s.id)}
                >
                  <span>{s.repo}</span>
                  <small>
                    {new Date(s.finished || s.created).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit"
                    })}
                  </small>
                </button>
              ))}
              <button
                type="button"
                className={!selectedShiftId && isExample ? "shift-chip is-selected" : "shift-chip"}
                onClick={() => onSelectShift?.(null)}
              >
                <span>Recorded showcase</span>
              </button>
            </div>
          )}

          <div>
            <p className="hero-eyebrow">05 · Morning Officer Handover</p>
            <h1 id="report-title" className="hero-title">Morning report</h1>
            <p className="hero-copy">
              {report.flaky ? (
                <>
                  <strong style={{ color: "var(--ink)" }}>
                    {report.fixes} of {report.flaky}
                  </strong>{" "}
                  flaky {report.flaky === 1 ? "test" : "tests"} cured and verified ({curePct}).
                </>
              ) : (
                "No intermittent failures detected in this shift."
              )}{" "}
              {report.quarantined > 0 && (
                <>
                  {report.quarantined}{" "}
                  {report.quarantined === 1 ? "suite needs" : "suites need"} human investigation.
                </>
              )}
            </p>
          </div>

          {report.executiveSummary && (
            <aside className="officer-brief">
              <strong>MorningOfficer brief</strong>
              <p>{report.executiveSummary}</p>
            </aside>
          )}

          <div className="hero-meta-strip">
            <div className="hero-meta-item">
              <span>SonarQube on main</span>
              <strong style={{ color: report.gate === "OK" ? "var(--accent-ok)" : "var(--ink)" }}>
                {report.gate || "LOCAL GATE"}
              </strong>
            </div>
            <div className="hero-meta-item">
              <span>Crash recoveries</span>
              <strong className="tabular">{report.recoveries ?? 0}</strong>
            </div>
            <div className="hero-meta-item">
              <span>Overnight sweeps</span>
              <strong className="tabular">{report.sweeps ?? 1}</strong>
            </div>
            <div className="hero-meta-item">
              <span>Shift cost</span>
              <strong className="tabular">
                {report.spent !== null
                  ? `$${report.spent.toFixed(4)}${report.budget ? ` / $${report.budget.toFixed(2)}` : ""}`
                  : "—"}
              </strong>
            </div>
          </div>
        </div>
      </article>

      {/* Numbered suite ledger */}
      <section className="editorial-section" aria-label="Test suite results">
        <div className="section-head">
          <span className="section-num tabular">01</span>
          <span className="section-label">Suite Results</span>
          <span className="section-meta tabular">
            {report.tests.length} {report.tests.length === 1 ? "suite" : "suites"} · Click any row to review diff
          </span>
        </div>

        <div className="suite-table-head" aria-hidden="true">
          <span>Test suite</span>
          <span>Initial / After fix</span>
          <span>Outcome</span>
          <span />
        </div>

        <ul className="suite-list" aria-label="Test results">
          {report.tests.map((test, index) => {
            const outcome = outcomes[test.status] || outcomes.QUARANTINED;
            return (
              <li key={test.file + index}>
                <button
                  type="button"
                  className="suite-row-btn"
                  onClick={() => onOpenSuite(test)}
                  aria-haspopup="dialog"
                >
                  <span className="suite-row-name">
                    <strong>{test.name}</strong>
                    <code>{test.file}</code>
                  </span>
                  <span className="suite-score-pair">
                    <span>
                      <span className="sr-only">Initial passes </span>
                      {test.initial.join("/")}
                    </span>
                    <span className="arrow">→</span>
                    {test.proof ? (
                      <span className="is-proof">
                        <span className="sr-only">After fix </span>
                        {test.proof.join("/")}
                      </span>
                    ) : (
                      <span className="is-empty">—</span>
                    )}
                  </span>
                  <span className="status-pill" data-tone={outcome.tone}>
                    <span className="live-dot" />
                    {outcome.label}
                  </span>
                  <Icon name="right" size={16} className="suite-row-arrow" />
                </button>
              </li>
            );
          })}
        </ul>

        <footer className="doc-footer">
          <div>
            <p style={{ margin: 0, fontSize: 13.5 }}>
              {report.isServer
                ? "Click any suite to inspect diffs, create a PR, merge, or discard."
                : isExample
                  ? "Have your own morning-report.json?"
                  : "Viewing your local JSON report."}
            </p>
            <p className="muted-note" style={{ marginTop: 4 }}>
              {report.isServer
                ? report.demo
                  ? "Sample API merges run locally inside the shift sandbox."
                  : report.canWrite
                    ? "Approved fixes open pull requests directly on GitHub."
                    : "Read-only snapshot — copy patches or connect write permissions."
                : "Local JSON files stay completely inside this browser tab."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {!isExample && !report.isServer && (
              <button
                type="button"
                className="quiet-link"
                onClick={() => {
                  setError("");
                  onReport(null);
                }}
              >
                Show recorded shift
              </button>
            )}
            <input
              type="file"
              hidden
              accept=".json,application/json"
              ref={input}
              onChange={importFile}
            />
            <button type="button" className="glass-btn" onClick={() => input.current.click()}>
              <Icon name="upload" size={15} /> Open report JSON
            </button>
          </div>
        </footer>
        {error && <p className="alert-error" role="alert">{error}</p>}
      </section>
    </motion.main>
  );
}
