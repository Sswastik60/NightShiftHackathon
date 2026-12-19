import { CLINIC_MODULES, STUDIO } from "../content/clinic";
import { navigateToClinic } from "../lib/handoff";

export function WebGLFallback() {
  return (
    <main className="fallback-page">
      <span className="mono" style={{ color: "var(--fg-faint)" }}>
        {STUDIO.name} {STUDIO.version} · Static Mode
      </span>
      <h1 style={{ fontSize: "var(--text-hero)", margin: "12px 0", letterSpacing: "-0.025em" }}>
        Autonomous Overnight Reliability Lab
      </h1>
      <p style={{ maxWidth: "60ch", color: "var(--fg-dim)", lineHeight: 1.6 }}>
        {STUDIO.description} Your browser reported WebGL unavailable, so the interactive 3D showcase fell back gracefully to accessible HTML.
      </p>
      <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", marginTop: "24px" }}>
        <a
          href={STUDIO.liveAppUrl}
          className="btn-prism"
          onClick={(e) => navigateToClinic(STUDIO.liveAppUrl, e)}
        >
          Open FlakeClinic →
        </a>
        <a href={STUDIO.githubUrl} className="btn-ghost" target="_blank" rel="noreferrer">
          View GitHub Repository ↗
        </a>
      </div>

      <section className="fallback-grid" aria-label="FlakeClinic modules">
        {CLINIC_MODULES.map((m) => (
          <article key={m.slug} className="fallback-card">
            <span className="mono" style={{ color: "var(--fg-faint)" }}>
              <span className="mono-idx">{m.index}</span> / {m.category} / {m.status}
            </span>
            <h2 style={{ margin: "8px 0" }}>{m.title}</h2>
            <p style={{ margin: 0, fontSize: "var(--text-sm)", color: "var(--fg-dim)" }}>
              {m.summary}
            </p>
          </article>
        ))}
      </section>
    </main>
  );
}
