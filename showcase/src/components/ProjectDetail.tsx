import { useEffect, useRef, useState } from "react";
import { CLINIC_MODULES } from "../content/clinic";
import { audio } from "../lib/audio";
import { navigateToClinic } from "../lib/handoff";
import { pushRouteUrl } from "../lib/router";
import { useSceneStore } from "../store/useSceneStore";

interface ProjectDetailProps {
  onBackToStack: (idx: number) => void;
}

export function ProjectDetail({ onBackToStack }: ProjectDetailProps) {
  const route = useSceneStore((s) => s.route);
  const activeSlug = useSceneStore((s) => s.activeSlug);
  const setRoute = useSceneStore((s) => s.setRoute);
  const setActiveIndex = useSceneStore((s) => s.setActiveIndex);
  const [loadedStills, setLoadedStills] = useState(false);
  const overlayRef = useRef<HTMLElement>(null);

  const idx = Math.max(
    0,
    CLINIC_MODULES.findIndex((m) => m.slug === activeSlug)
  );
  const mod = CLINIC_MODULES[idx];
  const nextIdx = (idx + 1) % CLINIC_MODULES.length;
  const nextMod = CLINIC_MODULES[nextIdx];

  // Reset scroll to top & run staggered skeleton-to-visual fade-in when opening/switching modules
  useEffect(() => {
    if (route !== "project") return;
    if (overlayRef.current) overlayRef.current.scrollTop = 0;
    setLoadedStills(false);
    const t = window.setTimeout(() => setLoadedStills(true), 220);
    return () => window.clearTimeout(t);
  }, [route, mod.slug]);

  useEffect(() => {
    if (route !== "project") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        audio.whoosh();
        setRoute("works");
        pushRouteUrl("works");
        onBackToStack(idx);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [route, idx, onBackToStack, setRoute]);

  if (route !== "project") return null;

  const goBack = () => {
    audio.whoosh();
    setRoute("works");
    pushRouteUrl("works");
    onBackToStack(idx);
  };

  const goNext = () => {
    audio.whoosh();
    setActiveIndex(nextIdx);
    setRoute("project", nextMod.slug);
    pushRouteUrl("project", nextMod.slug);
  };

  return (
    <article
      ref={overlayRef}
      className="project-overlay"
      aria-label={mod.title}
      data-lenis-prevent
      data-lenis-prevent-wheel
      data-lenis-prevent-touch
      data-lenis-prevent-keyboard
    >
      <div className="project-inner">
        <button type="button" className="project-back" onClick={goBack}>
          ← Back to the work
        </button>

        <header className="project-header">
          <div>
            <span className="mono" style={{ color: "var(--fg-faint)" }}>
              <span className="mono-idx">{mod.index}</span> / {mod.category} / {mod.status}
            </span>
            <h1 className="project-title">{mod.title}</h1>
          </div>
          <span className="project-metric-pill">{mod.metric}</span>
        </header>

        <section className="project-meta-grid" aria-label="Module metadata">
          <div>
            <span className="mono meta-label">Client</span>
            <span className="meta-value">{mod.client}</span>
          </div>
          <div>
            <span className="mono meta-label">Discipline</span>
            <span className="meta-value">{mod.discipline}</span>
          </div>
          <div>
            <span className="mono meta-label">Year</span>
            <span className="meta-value">{mod.year}</span>
          </div>
          <div>
            <span className="mono meta-label">Status</span>
            <span className="meta-value">Verified in production</span>
          </div>
        </section>

        <div className="project-body-grid">
          <div>
            <p className="project-overview">{mod.overview}</p>
            <ul className="project-highlights">
              {mod.highlights.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <div className="project-links">
              {mod.links.map((link, linkIdx) => {
                const isInternal = link.href.startsWith("/app");
                return (
                  <a
                    key={link.href + link.label}
                    href={link.href}
                    target={isInternal ? undefined : "_blank"}
                    rel={isInternal ? undefined : "noreferrer"}
                    onClick={isInternal ? (e) => navigateToClinic(link.href, e) : undefined}
                    className={linkIdx === 0 ? "btn-prism" : "btn-ghost"}
                  >
                    {link.label} {isInternal ? "→" : "↗"}
                  </a>
                );
              })}
            </div>
          </div>

          <div className="project-code-card">
            <span className="mono" style={{ color: "var(--fg-faint)" }}>
              Runtime Contract / Proof Trace
            </span>
            <pre>
              <code>{mod.codeSnippet}</code>
            </pre>
          </div>
        </div>

        <section className="stills-grid" aria-label="Module visual stills">
          {mod.stills.map((still) => (
            <figure key={still.label} className="still-card" style={{ margin: 0 }}>
              <div className="still-skeleton">
                <div
                  className={`still-visual tone-${still.tone} ${loadedStills ? "is-loaded" : ""}`}
                >
                  <span className="mono" style={{ color: "var(--fg)" }}>
                    {still.label}
                  </span>
                  <span className="mono" style={{ color: "var(--fg-faint)" }}>
                    <span className="mono-idx">{mod.index}</span> / {mod.category}
                  </span>
                </div>
              </div>
              <figcaption className="still-caption">{still.caption}</figcaption>
            </figure>
          ))}
        </section>

        <div className="video-frame" aria-label="Embedded video preview placeholder">
          <div className="video-play-ring" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
              <path d="M4 2.5L13.5 8L4 13.5V2.5Z" />
            </svg>
          </div>
          <span className="mono">{mod.videoLabel}</span>
          <span style={{ fontSize: "var(--text-xs)", color: "var(--fg-faint)" }}>
            Lazy-loaded media slot · Edit entries in src/content/clinic.ts
          </span>
        </div>

        <button type="button" className="next-project-card" onClick={goNext}>
          <div>
            <span className="mono" style={{ color: "var(--fg-faint)" }}>
              Next module · <span className="mono-idx">{nextMod.index}</span> / {nextMod.category}
            </span>
            <h2 className="next-project-title">{nextMod.title}</h2>
          </div>
          <span className="mono">Open →</span>
        </button>
      </div>
    </article>
  );
}
