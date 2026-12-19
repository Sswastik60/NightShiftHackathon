import { useState } from "react";
import { STUDIO } from "../content/clinic";
import { audio } from "../lib/audio";
import { navigateToClinic } from "../lib/handoff";
import { pushRouteUrl } from "../lib/router";
import { useSceneStore, type QualityTier } from "../store/useSceneStore";

interface HudOverlayProps {
  onScrollTo: (section: "hero" | "works", idx?: number) => void;
}

const QUALITY_OPTIONS: { id: QualityTier; label: string }[] = [
  { id: "high", label: "High" },
  { id: "balanced", label: "Balanced" },
  { id: "low", label: "Low" }
];

export function HudOverlay({ onScrollTo }: HudOverlayProps) {
  const route = useSceneStore((s) => s.route);
  const soundEnabled = useSceneStore((s) => s.soundEnabled);
  const setSoundEnabled = useSceneStore((s) => s.setSoundEnabled);
  const quality = useSceneStore((s) => s.quality);
  const setQuality = useSceneStore((s) => s.setQuality);
  const setRoute = useSceneStore((s) => s.setRoute);
  const hudText = useSceneStore((s) => s.hudText);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const latest = STUDIO.ticker[0];

  const goHero = () => {
    audio.blip(460, 0.05);
    setSettingsOpen(false);
    setRoute("hero");
    pushRouteUrl("hero");
    onScrollTo("hero");
  };

  const goWorks = () => {
    audio.blip(540, 0.05);
    setSettingsOpen(false);
    setRoute("works");
    pushRouteUrl("works");
    onScrollTo("works");
  };

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    audio.setEnabled(next);
    if (next) audio.blip(660, 0.055);
  };

  if (route === "loading") return null;

  return (
    <>
      <header className="hud-top">
        <button type="button" className="hud-brand" onClick={goHero} aria-label="FlakeClinic home">
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M12 2L21 7V17L12 22L3 17V7L12 2Z"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
            />
            <path d="M12 7V17M7 12H17" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          <span className="hud-brand-word">{STUDIO.name}</span>
          <span className="hud-brand-ver">{STUDIO.version}</span>
        </button>

        <nav className="hud-nav-pill" aria-label="Primary navigation">
          <button
            type="button"
            className={`hud-nav-btn ${route === "works" || route === "project" ? "is-active" : ""}`}
            onClick={goWorks}
          >
            Modules
          </button>
          <a
            href={STUDIO.githubUrl}
            target="_blank"
            rel="noreferrer"
            className="hud-nav-btn hud-nav-ext"
          >
            GitHub ↗
          </a>
          <a
            href={STUDIO.liveAppUrl}
            className="hud-nav-btn hud-nav-live"
            onClick={(e) => navigateToClinic(STUDIO.liveAppUrl, e)}
          >
            Open FlakeClinic →
          </a>
        </nav>
      </header>

      {/* Single minimal corner Settings button holding audio, quality, status & FPS telemetry */}
      <div className="settings-anchor">
        {settingsOpen && (
          <div className="settings-popover" role="dialog" aria-label="Display and audio settings">
            <div className="settings-row">
              <span className="settings-label">Audio</span>
              <button
                type="button"
                className={`settings-pill ${soundEnabled ? "is-on" : ""}`}
                onClick={toggleSound}
                aria-pressed={soundEnabled}
              >
                {soundEnabled ? "Sound On" : "Muted"}
              </button>
            </div>

            <div className="settings-row">
              <span className="settings-label">Quality</span>
              <div className="settings-seg" role="group" aria-label="Graphics quality">
                {QUALITY_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`settings-seg-btn ${quality === opt.id ? "is-active" : ""}`}
                    onClick={() => setQuality(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="settings-divider" />

            <div className="settings-meta">
              <div className="settings-kv">
                <span>Frame Rate</span>
                <span>{hudText.fps} FPS</span>
              </div>
              <div className="settings-kv">
                <span>Camera</span>
                <span>{hudText.coords}</span>
              </div>
              <div className="settings-status">
                <span className="settings-dot" aria-hidden="true" />
                <span>{latest.date} · {latest.text}</span>
              </div>
            </div>
          </div>
        )}

        <button
          type="button"
          className={`settings-fab ${settingsOpen ? "is-open" : ""}`}
          onClick={() => {
            audio.blip(520, 0.04);
            setSettingsOpen((o) => !o);
          }}
          aria-expanded={settingsOpen}
          aria-label="Toggle settings and telemetry"
          title="Settings & Telemetry"
        >
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.08a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        </button>
      </div>
    </>
  );
}
