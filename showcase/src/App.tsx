import { Component, useCallback, useEffect, useRef, type ReactNode } from "react";
import gsap from "gsap";
import { STUDIO } from "./content/clinic";
import { audio } from "./lib/audio";
import { navigateToClinic } from "./lib/handoff";
import { parsePathname, pushRouteUrl } from "./lib/router";
import { useSceneStore } from "./store/useSceneStore";
import { useLenisGsap } from "./hooks/useLenisGsap";
import { useViewport } from "./hooks/useViewport";
import { useDebugGui } from "./hooks/useDebugGui";
import { StudioScene } from "./scenes/StudioScene";
import { Preloader } from "./components/Preloader";
import { HudOverlay } from "./components/HudOverlay";
import { WorksOverlay } from "./components/WorksOverlay";
import { ProjectDetail } from "./components/ProjectDetail";
import { Footer } from "./components/Footer";
import { WebGLFallback } from "./components/WebGLFallback";

class SceneErrorBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

export function App() {
  useViewport();
  useDebugGui();
  const { scrollToSection } = useLenisGsap();

  const route = useSceneStore((s) => s.route);
  const webglFailed = useSceneStore((s) => s.webglFailed);
  const setRoute = useSceneStore((s) => s.setRoute);
  const setActiveIndex = useSceneStore((s) => s.setActiveIndex);
  const initialRouteRef = useRef(parsePathname(window.location.pathname));
  const heroLinesRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useSceneStore((s) => s.reducedMotion);

  // Crisp line-mask reveal landing at exact transform: none (zero subpixel blur)
  useEffect(() => {
    if (route !== "hero" || !heroLinesRef.current) return;
    const lines = heroLinesRef.current.querySelectorAll<HTMLElement>(".hero-line-inner");
    const extras = heroLinesRef.current.querySelectorAll<HTMLElement>(".hero-extra-reveal");
    if (reducedMotion) {
      gsap.set([lines, extras], { clearProps: "transform,opacity,willChange" });
      return;
    }
    const tl = gsap.timeline();
    tl.fromTo(
      lines,
      { yPercent: 108 },
      {
        yPercent: 0,
        duration: 0.9,
        ease: "expo.out",
        stagger: 0.08,
        clearProps: "transform,willChange"
      }
    ).fromTo(
      extras,
      { opacity: 0, y: 12 },
      {
        opacity: 1,
        y: 0,
        duration: 0.65,
        ease: "power3.out",
        stagger: 0.06,
        clearProps: "transform,opacity,willChange"
      },
      "-=0.5"
    );
    return () => {
      tl.kill();
    };
  }, [route, reducedMotion]);

  // Sync browser back/forward navigation with central scene state machine
  useEffect(() => {
    const onPop = () => {
      const parsed = parsePathname(window.location.pathname);
      if (parsed.index !== null) setActiveIndex(parsed.index);
      audio.duck(false);
      setRoute(parsed.route, parsed.slug);
      if (parsed.route === "hero" || parsed.route === "works") {
        scrollToSection(parsed.route, parsed.index ?? undefined);
      }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [scrollToSection, setActiveIndex, setRoute]);

  const handleLoaderComplete = useCallback(() => {
    const target = initialRouteRef.current;
    if (target.index !== null) setActiveIndex(target.index);
    setRoute(target.route, target.slug);
    audio.duck(false);
    if (target.route === "works") {
      window.setTimeout(() => scrollToSection("works", 0), 80);
    }
  }, [scrollToSection, setActiveIndex, setRoute]);

  const handleSelectModule = useCallback(
    (idx: number) => {
      scrollToSection("works", idx);
    },
    [scrollToSection]
  );

  if (webglFailed) {
    return <WebGLFallback />;
  }

  return (
    <>
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>

      <SceneErrorBoundary fallback={<WebGLFallback />}>
        <StudioScene />
      </SceneErrorBoundary>

      <Preloader onComplete={handleLoaderComplete} />
      <HudOverlay onScrollTo={scrollToSection} />

      <main
        id="main-content"
        className={`scroll-stage ${route === "project" ? "is-hidden-by-overlay" : ""}`}
      >
        {/* Scroll height anchors for Lenis + ScrollTrigger */}
        <section className="stage-hero" aria-label="FlakeClinic v2.0 hero" />
        <section className="stage-works" aria-label="FlakeClinic glass module stack" />
        <Footer onScrollTo={scrollToSection} />
      </main>

      {/* Fixed editorial overlays driven by route FSM — real DOM text, zero parent transform */}
      <section
        className={`hero-overlay ${route === "hero" ? "" : "is-hidden"}`}
        aria-hidden={route !== "hero"}
      >
        <div className="hero-content" ref={heroLinesRef}>
          <h1 className="hero-h1">
            <span className="hero-line-mask">
              <span className="hero-line-inner">Flaky tests</span>
            </span>
            <span className="hero-line-mask">
              <span className="hero-line-inner">cured while</span>
            </span>
            <span className="hero-line-mask">
              <span className="hero-line-inner">you sleep.</span>
            </span>
          </h1>

          <p className="hero-sub hero-extra-reveal">
            Autonomous agents that stress-hunt intermittent failures inside isolated Docker sandboxes, cure root races in git worktrees, and prove determinism before morning.
          </p>

          <div className="hero-cta-row hero-extra-reveal">
            <button
              type="button"
              className="btn-prism"
              onClick={() => {
                audio.whoosh();
                setRoute("works");
                pushRouteUrl("works");
                scrollToSection("works", 0);
              }}
            >
              Explore 8 modules ↓
            </button>
            <a
              href={STUDIO.liveAppUrl}
              className="btn-ghost"
              onClick={(e) => navigateToClinic(STUDIO.liveAppUrl, e)}
            >
              Open FlakeClinic →
            </a>
          </div>
        </div>
      </section>

      <WorksOverlay onSelectIndex={handleSelectModule} />
      <ProjectDetail onBackToStack={handleSelectModule} />
    </>
  );
}
