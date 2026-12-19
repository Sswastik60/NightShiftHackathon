import { useEffect, useRef } from "react";
import { CLINIC_MODULES } from "../content/clinic";
import { audio } from "../lib/audio";
import { pushRouteUrl } from "../lib/router";
import { useSceneStore } from "../store/useSceneStore";

interface WorksOverlayProps {
  onSelectIndex: (idx: number) => void;
}

export function WorksOverlay({ onSelectIndex }: WorksOverlayProps) {
  const route = useSceneStore((s) => s.route);
  const footerVisible = useSceneStore((s) => s.footerVisible);
  const activeIndex = useSceneStore((s) => s.activeIndex);
  const hoveredIndex = useSceneStore((s) => s.hoveredIndex);
  const setRoute = useSceneStore((s) => s.setRoute);
  const setActiveIndex = useSceneStore((s) => s.setActiveIndex);
  const cursorRef = useRef<HTMLDivElement>(null);

  const mod = CLINIC_MODULES[activeIndex] ?? CLINIC_MODULES[0];
  const isWorks = route === "works" && !footerVisible;

  // Smooth custom ring cursor tracking
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const el = cursorRef.current;
      if (!el) return;
      const scale = useSceneStore.getState().hoveredIndex !== null && useSceneStore.getState().route === "works" ? 1 : 0.4;
      el.style.transform = `translate3d(${e.clientX - 34}px, ${e.clientY - 34}px, 0) scale(${scale})`;
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    return () => window.removeEventListener("mousemove", onMove);
  }, []);

  // Keyboard navigation across the glass card stack
  useEffect(() => {
    if (!isWorks) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowDown" || e.key === "ArrowRight") {
        e.preventDefault();
        const next = Math.min(CLINIC_MODULES.length - 1, activeIndex + 1);
        setActiveIndex(next);
        onSelectIndex(next);
        audio.blip(520 + next * 20, 0.04);
      } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
        e.preventDefault();
        const prev = Math.max(0, activeIndex - 1);
        setActiveIndex(prev);
        onSelectIndex(prev);
        audio.blip(520 + prev * 20, 0.04);
      } else if (e.key === "Enter" && document.activeElement === document.body) {
        audio.whoosh();
        setRoute("project", mod.slug);
        pushRouteUrl("project", mod.slug);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isWorks, activeIndex, mod.slug, onSelectIndex, setActiveIndex, setRoute]);

  const openModule = () => {
    audio.whoosh();
    setRoute("project", mod.slug);
    pushRouteUrl("project", mod.slug);
  };

  return (
    <>
      <section
        className={`works-overlay ${isWorks ? "is-active" : ""}`}
        aria-label="FlakeClinic architecture modules"
        aria-hidden={!isWorks}
      >
        <div className="works-callout">
          <div className="works-leader" aria-hidden="true" />
          <div>
            <span className="mono works-meta">
              <span
                className={`status-glyph is-${mod.status.toLowerCase()}`}
                aria-hidden="true"
              />
              <span className="mono-idx">{mod.index}</span> / {mod.category} / {mod.status}
            </span>
            <h2 className="works-title">{mod.title}</h2>
            <p className="works-desc">{mod.summary}</p>
            <div className="works-actions">
              <button
                type="button"
                className="btn-prism"
                onClick={openModule}
                tabIndex={isWorks ? 0 : -1}
              >
                Inspect module →
              </button>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  const prev = Math.max(0, activeIndex - 1);
                  setActiveIndex(prev);
                  onSelectIndex(prev);
                }}
                disabled={activeIndex === 0}
                tabIndex={isWorks ? 0 : -1}
                aria-label="Previous module"
              >
                ↑ Prev
              </button>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  const next = Math.min(CLINIC_MODULES.length - 1, activeIndex + 1);
                  setActiveIndex(next);
                  onSelectIndex(next);
                }}
                disabled={activeIndex === CLINIC_MODULES.length - 1}
                tabIndex={isWorks ? 0 : -1}
                aria-label="Next module"
              >
                Next ↓
              </button>
            </div>
          </div>
        </div>

        <aside className="works-rail" aria-label="Module index selector">
          {CLINIC_MODULES.map((item, idx) => (
            <button
              key={item.slug}
              type="button"
              className={`works-rail-btn ${idx === activeIndex ? "is-active" : ""}`}
              onClick={() => {
                setActiveIndex(idx);
                onSelectIndex(idx);
                audio.blip(540 + idx * 18, 0.04);
              }}
              tabIndex={isWorks ? 0 : -1}
              aria-current={idx === activeIndex ? "true" : undefined}
            >
              <span>{item.index}</span>
              <span className="rail-bar" aria-hidden="true" />
            </button>
          ))}
        </aside>
      </section>

      <div
        ref={cursorRef}
        className={`custom-cursor ${isWorks && hoveredIndex !== null ? "is-visible" : ""}`}
        aria-hidden="true"
      >
        View
      </div>
    </>
  );
}
