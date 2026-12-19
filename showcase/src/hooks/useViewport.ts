import { useEffect, useState } from "react";
import { useSceneStore } from "../store/useSceneStore";

function detectWebGL(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGL2RenderingContext && (canvas.getContext("webgl2") || canvas.getContext("webgl"))
    );
  } catch {
    return false;
  }
}

export function useViewport() {
  const [isMobile, setIsMobile] = useState(
    () => (typeof window !== "undefined" ? window.innerWidth <= 900 : false)
  );
  const setReducedMotion = useSceneStore((s) => s.setReducedMotion);
  const setWebglFailed = useSceneStore((s) => s.setWebglFailed);
  const setQuality = useSceneStore((s) => s.setQuality);

  useEffect(() => {
    if (!detectWebGL()) {
      setWebglFailed(true);
    }

    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () => setReducedMotion(mq.matches);
    syncMotion();
    mq.addEventListener("change", syncMotion);

    const onResize = () => {
      const mobile = window.innerWidth <= 900;
      setIsMobile(mobile);
      if (mobile) {
        setQuality("balanced");
      }
    };
    onResize();
    window.addEventListener("resize", onResize, { passive: true });

    return () => {
      mq.removeEventListener("change", syncMotion);
      window.removeEventListener("resize", onResize);
    };
  }, [setQuality, setReducedMotion, setWebglFailed]);

  return { isMobile };
}
