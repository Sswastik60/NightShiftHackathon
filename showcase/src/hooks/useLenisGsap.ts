import { useEffect, useRef } from "react";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { CLINIC_MODULES } from "../content/clinic";
import { useSceneStore } from "../store/useSceneStore";

gsap.registerPlugin(ScrollTrigger);

/**
 * Syncs Lenis smooth scrolling directly to GSAP's ticker and ScrollTrigger.
 * Locks root scrolling whenever an overlay route (loading / project) is open
 * so there is never a double scrollbar.
 */
export function useLenisGsap() {
  const lenisRef = useRef<Lenis | null>(null);
  const route = useSceneStore((s) => s.route);

  useEffect(() => {
    const lenis = new Lenis({
      lerp: 0.09,
      smoothWheel: true,
      wheelMultiplier: 1.0,
      touchMultiplier: 1.4,
      syncTouch: true,
      allowNestedScroll: true,
      prevent: (node) =>
        node instanceof HTMLElement &&
        Boolean(node.closest("[data-lenis-prevent], .project-overlay"))
    });
    lenisRef.current = lenis;

    const handleScroll = () => {
      ScrollTrigger.update();
      const state = useSceneStore.getState();
      if (state.route === "loading" || state.route === "project") {
        return;
      }

      const footerEl = document.querySelector(".scroll-stage > .site-footer");
      const footerTop = footerEl ? footerEl.getBoundingClientRect().top : Infinity;
      const inFooter = footerTop < window.innerHeight * 0.88;
      if (inFooter !== state.footerVisible) {
        state.setFooterVisible(inFooter);
      }

      const heroEl = document.querySelector(".stage-hero");
      const worksEl = document.querySelector(".stage-works");
      const heroH = heroEl ? heroEl.clientHeight : window.innerHeight;
      const worksH = worksEl ? worksEl.clientHeight : window.innerHeight * 2.6;

      // Normalized progress across hero -> works stack (0..1)
      const stackStart = heroH * 0.45;
      const stackSpan = Math.max(1, worksH - window.innerHeight * 0.35);
      const stackT = Math.min(1, Math.max(0, (window.scrollY - stackStart) / stackSpan));

      state.setScrollProgress(stackT);

      if (window.scrollY > heroH * 0.36 && state.route === "hero") {
        state.setRoute("works");
      } else if (window.scrollY <= heroH * 0.36 && state.route === "works") {
        state.setRoute("hero");
      }

      if (window.scrollY > heroH * 0.36 && !inFooter) {
        const idx = Math.min(
          CLINIC_MODULES.length - 1,
          Math.max(0, Math.round(stackT * (CLINIC_MODULES.length - 1)))
        );
        if (idx !== state.activeIndex) {
          state.setActiveIndex(idx);
        }
      }
    };

    lenis.on("scroll", handleScroll);

    const tick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  // Lock page scrollbars cleanly while overlays are active (fixes double scrollbar!)
  useEffect(() => {
    const locked = route === "loading" || route === "project";
    document.documentElement.classList.toggle("is-scroll-locked", locked);
    const lenis = lenisRef.current;
    if (!lenis) return;
    if (locked) {
      lenis.stop();
    } else {
      lenis.start();
    }
    return () => {
      document.documentElement.classList.remove("is-scroll-locked");
    };
  }, [route]);

  const scrollToSection = (section: "hero" | "works", moduleIndex?: number) => {
    const lenis = lenisRef.current;
    const heroEl = document.querySelector(".stage-hero");
    const worksEl = document.querySelector(".stage-works");
    const heroH = heroEl ? heroEl.clientHeight : window.innerHeight;
    const worksH = worksEl ? worksEl.clientHeight : window.innerHeight * 2.6;

    let targetY = 0;
    if (section === "works") {
      const idx = moduleIndex ?? useSceneStore.getState().activeIndex;
      const frac = idx / Math.max(1, CLINIC_MODULES.length - 1);
      const stackStart = heroH * 0.45;
      const stackSpan = Math.max(1, worksH - window.innerHeight * 0.35);
      targetY = stackStart + frac * stackSpan;
    }

    useSceneStore.getState().setFooterVisible(false);

    if (lenis) {
      lenis.start();
      lenis.scrollTo(targetY, { duration: 0.95 });
    } else {
      window.scrollTo({ top: targetY, behavior: "smooth" });
    }
  };

  return { scrollToSection };
}
