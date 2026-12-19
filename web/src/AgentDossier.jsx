import { motion } from "framer-motion";
import { GLASS_AGENTS, getAgentMetric, getAgentReadout, getAgentStatus } from "./agentMeta.js";
import { formatEventLine } from "./pixelClinic.js";
import { AgentVisual } from "./GlassShaders.jsx";
import { Icon } from "./shared.jsx";
import { outcomes } from "./report.mjs";

export function AgentDossier({
  agentId,
  snapshot,
  job,
  report,
  onBack,
  onSelectAgent,
  onOpenSuite,
  onOpenReport
}) {
  const index = Math.max(0, GLASS_AGENTS.findIndex(a => a.id === agentId));
  const agent = GLASS_AGENTS[index];
  const nextAgent = GLASS_AGENTS[(index + 1) % GLASS_AGENTS.length];
  const status = getAgentStatus(agent.id, snapshot, job);
  const metric = getAgentMetric(agent.id, snapshot, report);
  const readout = getAgentReadout(agent, snapshot, job);
  const logs = snapshot?.logs?.[agent.id] || [];
  const suites = report?.tests || [];

  return (
    <motion.main
      className="doc-page"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: "easeOut" }}
      aria-labelledby="dossier-title"
    >
      <div className="doc-back-row">
        <button type="button" className="quiet-link" onClick={onBack}>
          <Icon name="back" size={14} /> Back to the agents
        </button>
        <div className="flex items-center gap-3">
          {job?.status === "completed" && (
            <button type="button" className="glass-btn" onClick={onOpenReport}>
              Morning report
            </button>
          )}
        </div>
      </div>

      {/* Wide beveled optical-glass hero card (forged.mp4 f2_13.8s.png) */}
      <article
        className="optical-slab optical-hero"
        style={{
          "--prism-a": agent.prism[0],
          "--prism-b": agent.prism[1],
          "--prism-c": agent.prism[2]
        }}
      >
        <div className="optical-hero-inner hero-grid is-single">
          <div className="hero-corner-row">
            <span className="tabular">{agent.index} / 0{GLASS_AGENTS.length}</span>
            <span className="inline-flex items-center gap-2">
              <span
                className={
                  status.key === "active"
                    ? "live-dot is-active"
                    : status.key === "done"
                      ? "live-dot is-info"
                      : "live-dot is-idle"
                }
              />
              {status.label}
            </span>
          </div>

          <div>
            <p className="hero-eyebrow">{agent.discipline} · {agent.engine}</p>
            <h1 id="dossier-title" className="hero-title">{agent.shortName}</h1>
            <p className="hero-copy">{readout}</p>
          </div>

          <div className="hero-meta-strip">
            <div className="hero-meta-item">
              <span>Station</span>
              <strong>{agent.station}</strong>
            </div>
            <div className="hero-meta-item">
              <span>Signal</span>
              <strong className="tabular">{metric}</strong>
            </div>
            <div className="hero-meta-item">
              <span>Logged events</span>
              <strong className="tabular">{logs.length}</strong>
            </div>
            <div className="hero-meta-item">
              <span>Engine</span>
              <strong>{agent.engine}</strong>
            </div>
          </div>
        </div>
      </article>

      {/* 01 // CURRENT TASK */}
      <section className="editorial-section" aria-label="Live visualization">
        <div className="section-head">
          <span className="section-num tabular">01</span>
          <span className="section-label">Live Telemetry</span>
          <span className="section-meta">{agent.roleSummary}</span>
        </div>

        <div className="dossier-stage">
          <AgentVisual
            agentId={agent.id}
            snapshot={snapshot}
            report={report}
            active={status.key === "active"}
            compact={false}
          />
        </div>
      </section>

      {/* 02 // LIVE EVENT STREAM */}
      <section className="editorial-section" aria-label="Live event stream">
        <div className="section-head">
          <span className="section-num tabular">02</span>
          <span className="section-label">Event Stream</span>
          <span className="section-meta tabular">{logs.length} recorded</span>
        </div>

        <div className="stream-panel">
          {logs.length === 0 ? (
            <p className="stream-empty">
              {status.key === "active"
                ? "Listening for the next event frame from this station…"
                : "No live events recorded for this agent yet. Preview a shift or launch a run to stream real events here."}
            </p>
          ) : (
            <ol className="stream-list">
              {logs.slice(-24).reverse().map((ev, idx) => (
                <li key={ev.seq || `${ev.stage}-${idx}`} className="stream-row">
                  <span className="stream-time">
                    {new Date(ev.at || Date.now()).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                      second: "2-digit"
                    })}
                  </span>
                  <span className="stream-stage">{ev.stage}</span>
                  <span>{formatEventLine(ev)}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>

      {/* 03 // HANDOFF & ARTIFACTS */}
      <section className="editorial-section" aria-label="Suites in shift">
        <div className="section-head">
          <span className="section-num tabular">03</span>
          <span className="section-label">Suites & Artifacts</span>
          <span className="section-meta tabular">{suites.length} suites</span>
        </div>

        {suites.length === 0 ? (
          <p className="muted-note">No suites loaded yet.</p>
        ) : (
          <>
            <div className="suite-table-head" aria-hidden="true">
              <span>Test suite</span>
              <span>Initial / Proof</span>
              <span>Outcome</span>
              <span />
            </div>
            <ul className="suite-list">
              {suites.map((test, idx) => {
                const outcome = outcomes[test.status] || outcomes.QUARANTINED;
                return (
                  <li key={test.file + idx}>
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
                        <span>{test.initial.join("/")}</span>
                        <span className="arrow">→</span>
                        {test.proof ? (
                          <span className="is-proof">{test.proof.join("/")}</span>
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
          </>
        )}
      </section>

      {/* Next agent editorial link (forged.mp4 f4_27.7s.png) */}
      <footer className="next-banner">
        <div className="section-head" style={{ marginBottom: 4 }}>
          <span className="section-num tabular">{nextAgent.index}</span>
          <span className="section-label">Next Agent</span>
          <span className="section-meta">{nextAgent.engine}</span>
        </div>
        <button
          type="button"
          className="next-banner-link"
          onClick={() => {
            onSelectAgent(nextAgent.id);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        >
          <span className="next-title-row">
            <span className="next-dot" style={{ background: nextAgent.dot }} />
            <span>
              <span className="next-title block">{nextAgent.shortName}</span>
              <span className="next-sub block">{nextAgent.discipline} · {nextAgent.station}</span>
            </span>
          </span>
          <span className="next-arrow" aria-hidden="true">↗</span>
        </button>
      </footer>
    </motion.main>
  );
}
