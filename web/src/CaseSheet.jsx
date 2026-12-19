import { useLayoutEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Icon } from "./shared.jsx";
import { outcomes, verified } from "./report.mjs";

const stories = {
  "cache-store": {
    title: "Isolated session cache.",
    cause: "Alice and Bob ran their tests concurrently. Both sessions wrote to the same cache file, allowing one session to overwrite the other’s state.",
    result: "Tirion gave each session its own file inside an isolated worktree. Both assertions stayed intact, all 20 reruns passed, and the patch waited cleanly for human review."
  },
  "batch-order": {
    title: "The last order came first.",
    cause: "Three jobs started in order, but each worker pushed its result on completion instead of preserving slot index.",
    result: "The repair run terminated before completion. FlakeClinic quarantined the test without staging any partial patch."
  },
  "event-buffer": {
    title: "Eight milliseconds too soon.",
    cause: "The test checked for both deliveries after 8 ms while a single flush could take nearly twice that long.",
    result: "The candidate patch failed on rerun verification. FlakeClinic halted promotion and kept the change out of review."
  },
  "port-probe": {
    title: "One port, two servers.",
    cause: "Two servers competed for port 45123. Whenever the first remained open, the second crashed on bind.",
    result: "Every attempt failed deterministically this shift (0/10). FlakeClinic requires both passes and failures to label flakiness, so it set this suite aside."
  },
  "invoice-tax": {
    title: "Deterministic product bug.",
    cause: "A $100 order with 20% off and 10% tax should total $88, but the invoice taxed full price and charged $90.",
    result: "Failed 10/10 consistently. FlakeClinic preserved the assertion untouched and flagged product code for human review."
  },
  "token-bucket": {
    title: "Right on time.",
    cause: "The bucket refilled on time across all 10 initial runs this shift.",
    result: "10/10 clean pass. No code touched."
  }
};

function localStory(test) {
  if (test.status === "CLEAN") {
    return {
      title: "All checks passed.",
      cause: "Every initial stress run passed. No patch was staged."
    };
  }
  return {
    title: test.status === "REVERTED"
      ? "Patch discarded."
      : verified(test)
        ? "Verified deterministic cure."
        : "Needs human investigation.",
    cause: test.diagnosis || test.reason || "No diagnosis summary was recorded.",
    result: test.status === "READY_FOR_APPROVAL"
      ? (test.strategy ? `Fix strategy: ${test.strategy}` : "Waiting for your review below.")
      : test.status === "APPROVED_MERGED"
        ? `Approved and merged${test.mergeCommit ? ` (${test.mergeCommit.slice(0, 7)})` : ""}.`
        : test.status === "REVERTED"
          ? "The candidate branch and worktree were cleaned up without touching main."
          : test.diagnosis && test.diagnosis !== test.reason
            ? test.reason
            : ""
  };
}

function Score({ label, score: [passed, total], isInitial }) {
  return (
    <div className="score-box">
      <div className="score-box-top">
        <span>{label}</span>
        <strong>{passed}/{total}</strong>
      </div>
      <div className={isInitial ? "score-bar is-initial" : "score-bar"} aria-hidden="true">
        <div style={{ width: `${(passed / Math.max(1, total)) * 100}%` }} />
      </div>
    </div>
  );
}

function RecordedPatch() {
  return (
    <details className="diff-details" open>
      <summary>Candidate diff · 5c5d61f</summary>
      <div className="diff-scroll">
        {["a", "b"].map((session, i) => (
          <div key={session}>
            <code className="diff-hunk">@@ session-{session} · line {i === 0 ? 14 : 21} @@</code>
            <code className="removed">- const cache = new FileCache();</code>
            <code className="added">+ const cache = new FileCache(".cache/session-{session}.json");</code>
          </div>
        ))}
      </div>
    </details>
  );
}

function DiffViewer({ diff, commit }) {
  const lines = diff.split(/\r?\n/);
  return (
    <details className="diff-details" open>
      <summary>Candidate diff {commit ? `· ${commit.slice(0, 7)}` : ""}</summary>
      <div className="diff-scroll">
        {lines.map((line, idx) => {
          const cls = line.startsWith("+") && !line.startsWith("+++")
            ? "added"
            : line.startsWith("-") && !line.startsWith("---")
              ? "removed"
              : line.startsWith("@@") || line.startsWith("diff ")
                ? "diff-hunk"
                : "diff-ctx";
          return <code key={idx} className={cls}>{line || " "}</code>;
        })}
      </div>
    </details>
  );
}

export function CaseSheet({ test, report, isExample, onReview, onClose, onOpenReport }) {
  const dialog = useRef(null);
  const [busyAction, setBusyAction] = useState("");
  const [reviewError, setReviewError] = useState("");
  const [copied, setCopied] = useState(false);

  const outcome = outcomes[test.status] || outcomes.QUARANTINED;
  const fallback = localStory(test);
  const { title, cause, result } = isExample && stories[test.name] ? stories[test.name] : fallback;

  useLayoutEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);

  async function triggerReview(action) {
    if (!onReview) return;
    setReviewError("");
    setBusyAction(action);
    try {
      await onReview(test, action);
    } catch (err) {
      setReviewError(err.message);
    } finally {
      setBusyAction("");
    }
  }

  async function copyDiff() {
    try {
      await navigator.clipboard.writeText(test.diff);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setReviewError("Could not copy diff to clipboard.");
    }
  }

  const canAct = Boolean(report?.isServer && test.status === "READY_FOR_APPROVAL" && onReview);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="case-title"
      className="glass-modal"
      onCancel={e => {
        e.preventDefault();
        onClose();
      }}
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.article
        className="optical-slab case-sheet-glass"
        initial={{ opacity: 0, y: 20, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.22, ease: "easeOut" }}
      >
        <header className="modal-header">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="status-pill" data-tone={outcome.tone}>
              <span className="live-dot" />
              {outcome.label}
            </span>
            {test.category && (
              <span className="status-pill" data-tone="slate">{test.category}</span>
            )}
          </div>
          <button type="button" className="modal-close" aria-label="Close case" onClick={onClose}>
            <Icon name="close" size={16} />
          </button>
        </header>

        <h2 id="case-title" className="modal-title">{title}</h2>
        <code className="modal-file">{test.file}</code>

        <p className="modal-copy">{cause}</p>

        <div className="score-grid">
          <Score label="Initial passes" score={test.initial} isInitial />
          {test.proof && <Score label="Determinism proof" score={test.proof} isInitial={false} />}
        </div>

        {result && <p className="modal-copy">{result}</p>}

        {(test.sonarPassed || Number.isFinite(test.cost) || Number.isFinite(test.avgMs) || test.branch) && (
          <div className="meta-inline">
            {test.sonarPassed && (
              <span className="inline-flex items-center gap-1" style={{ color: "var(--accent-ok)" }}>
                <Icon name="tick" size={14} /> SonarJS passed
              </span>
            )}
            {Number.isFinite(test.cost) && <span>Cost ${test.cost ? test.cost.toFixed(4) : "0"}</span>}
            {Number.isFinite(test.avgMs) && <span>Avg {Math.round(test.avgMs)}ms</span>}
            {test.branch && <span>Branch <code>{test.branch}</code></span>}
          </div>
        )}

        {test.publication?.url && (
          <p className="modal-file" style={{ marginTop: 8 }}>
            Pull Request:{" "}
            <a
              href={test.publication.url}
              target="_blank"
              rel="noreferrer"
              style={{ color: "var(--accent-info)", textDecoration: "underline" }}
            >
              #{test.publication.number} on GitHub
            </a>
            {test.gate && ` · SonarQube: ${test.gate.sonar} · Branch: ${test.gate.branch}`}
          </p>
        )}

        {test.sampleError && (
          <details className="diff-details">
            <summary>Failure excerpt</summary>
            <pre className="trace-box">{test.sampleError}</pre>
          </details>
        )}

        {test.diff && <DiffViewer diff={test.diff} commit={test.commit} />}
        {isExample && test.commit === "5c5d61f68a68bc427111f59591b5d6f7f2b1ae8c" && <RecordedPatch />}

        {canAct && (
          <section className="review-bar" aria-label="Human review actions">
            {report.demo ? (
              <>
                <button
                  type="button"
                  className="glass-btn is-solid"
                  disabled={Boolean(busyAction)}
                  onClick={() => triggerReview("approve")}
                >
                  <Icon name="tick" size={14} />
                  {busyAction === "approve" ? "Merging…" : "Approve & Merge"}
                </button>
                <button
                  type="button"
                  className="glass-btn is-danger"
                  disabled={Boolean(busyAction)}
                  onClick={() => triggerReview("discard")}
                >
                  {busyAction === "discard" ? "Discarding…" : "Discard Patch"}
                </button>
              </>
            ) : report.canWrite ? (
              !test.publication?.number ? (
                <>
                  <button
                    type="button"
                    className="glass-btn is-solid"
                    disabled={Boolean(busyAction)}
                    onClick={() => triggerReview("publish")}
                  >
                    {busyAction === "publish" ? "Creating PR…" : "Create Pull Request"}
                  </button>
                  <button
                    type="button"
                    className="glass-btn is-danger"
                    disabled={Boolean(busyAction)}
                    onClick={() => triggerReview("discard")}
                  >
                    Discard Patch
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="glass-btn"
                    disabled={Boolean(busyAction)}
                    onClick={() => triggerReview("refresh")}
                  >
                    <Icon name="refresh" size={13} />
                    {busyAction === "refresh" ? "Checking…" : "Refresh Checks"}
                  </button>
                  <button
                    type="button"
                    className="glass-btn is-solid"
                    disabled={Boolean(busyAction)}
                    onClick={() => triggerReview("merge")}
                  >
                    <Icon name="tick" size={14} />
                    {busyAction === "merge" ? "Merging…" : "Merge Pull Request"}
                  </button>
                  <button
                    type="button"
                    className="glass-btn is-danger"
                    disabled={Boolean(busyAction)}
                    onClick={() => triggerReview("discard")}
                  >
                    Close PR & Discard
                  </button>
                </>
              )
            ) : (
              <>
                {test.diff && (
                  <button type="button" className="glass-btn is-solid" onClick={copyDiff}>
                    <Icon name="copy" size={14} />
                    {copied ? "Diff copied" : "Copy Patch Diff"}
                  </button>
                )}
                <button
                  type="button"
                  className="glass-btn is-danger"
                  disabled={Boolean(busyAction)}
                  onClick={() => triggerReview("discard")}
                >
                  Discard Patch
                </button>
              </>
            )}
          </section>
        )}

        {reviewError && <p className="alert-error" role="alert">{reviewError}</p>}

        <footer className="doc-footer">
          <button type="button" className="quiet-link" onClick={onClose}>
            Close
          </button>
          {onOpenReport && (
            <button
              type="button"
              className="glass-btn"
              onClick={() => {
                onClose();
                onOpenReport();
              }}
            >
              Morning report <Icon name="right" size={14} />
            </button>
          )}
        </footer>
      </motion.article>
    </dialog>
  );
}
