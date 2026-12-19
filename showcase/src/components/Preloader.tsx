import { useEffect, useRef, useState } from "react";
import { useProgress } from "@react-three/drei";
import { STUDIO } from "../content/clinic";
import { TIMING } from "../lib/constants";
import { audio } from "../lib/audio";
import { useSceneStore } from "../store/useSceneStore";

interface PreloaderProps {
  onComplete: () => void;
}

function shouldSkipIntro(): boolean {
  if (typeof window === "undefined") return false;
  if (new URLSearchParams(window.location.search).get("from") === "app") return true;
  try {
    return sessionStorage.getItem("fc_seen_intro") === "1";
  } catch {
    return false;
  }
}

export function Preloader({ onComplete }: PreloaderProps) {
  const { progress } = useProgress();
  const skipNow = useRef(shouldSkipIntro());
  const [displayPct, setDisplayPct] = useState(0);
  const [ready, setReady] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [removed, setRemoved] = useState(() => skipNow.current);
  const reducedMotion = useSceneStore((s) => s.reducedMotion);
  const setSoundEnabled = useSceneStore((s) => s.setSoundEnabled);
  const startRef = useRef(Date.now());
  const finishedRef = useRef(false);

  // Skip preloader immediately when returning from /app/ or after first view in session
  useEffect(() => {
    if (!skipNow.current || finishedRef.current) return;
    finishedRef.current = true;
    onComplete();
    if (window.location.search.includes("from=app")) {
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, [onComplete]);

  // Tie counter to real drei useProgress + wall-clock floor so slower GPUs never stall the loader
  useEffect(() => {
    if (skipNow.current) return;
    const id = window.setInterval(() => {
      const elapsed = Date.now() - startRef.current;
      const target = Math.max(progress, Math.min(100, Math.round((elapsed / TIMING.LOADER_MIN_MS) * 100)));
      setDisplayPct(target);
      if (target >= 100 && elapsed >= TIMING.LOADER_MIN_MS) {
        setReady(true);
        window.clearInterval(id);
      }
    }, 36);
    return () => window.clearInterval(id);
  }, [progress]);

  const enter = (withSound: boolean) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    try {
      sessionStorage.setItem("fc_seen_intro", "1");
    } catch {
      // Ignore restricted storage
    }
    setSoundEnabled(withSound);
    audio.setEnabled(withSound);
    if (withSound) audio.whoosh();
    setExiting(true);
    onComplete();
    window.setTimeout(() => setRemoved(true), reducedMotion ? 120 : 980);
  };

  if (removed) return null;

  return (
    <div
      className={`preloader ${exiting ? "is-exiting" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label="Loading FlakeClinic v2.0"
    >
      <svg className="preloader-mark" viewBox="0 0 96 96" aria-hidden="true">
        <path
          className="preloader-stroke"
          d="M48 10 L82 29 L82 67 L48 86 L14 67 L14 29 Z M48 26 L48 70 M26 48 L70 48"
        />
        <path
          d="M82 29 L82 67 L48 86"
          fill="none"
          stroke="var(--coral)"
          strokeOpacity="0.65"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
      </svg>

      <div className="preloader-pct" aria-live="polite">
        {String(displayPct).padStart(3, "0")}%
      </div>

      <div className="preloader-line-wrap" aria-hidden="true">
        <div
          className="preloader-line-fill"
          style={{ transform: `scaleX(${displayPct / 100})` }}
        />
      </div>

      <p className="mono preloader-tagline">{STUDIO.tagline}</p>

      <div className="preloader-actions">
        <button
          type="button"
          className="btn-prism"
          disabled={!ready}
          style={{ opacity: ready ? 1 : 0.45 }}
          onClick={() => enter(true)}
        >
          Enter with sound
        </button>
        <button
          type="button"
          className="btn-ghost"
          disabled={!ready}
          style={{ opacity: ready ? 1 : 0.45 }}
          onClick={() => enter(false)}
        >
          Continue without sound
        </button>
      </div>

      <button
        type="button"
        className="preloader-skip"
        onClick={() => enter(false)}
        aria-label="Skip intro"
      >
        Skip intro →
      </button>
    </div>
  );
}
