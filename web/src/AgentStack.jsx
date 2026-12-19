import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { GLASS_AGENTS, getAgentMetric, getAgentReadout, getAgentStatus } from "./agentMeta.js";
import { AgentVisual } from "./GlassShaders.jsx";
import { Icon } from "./shared.jsx";

function wrapDelta(index, activeIndex, total) {
  let d = index - activeIndex;
  const half = Math.floor(total / 2);
  if (d > half) d -= total;
  if (d < -half) d += total;
  return d;
}

function formatCountdown(targetMs, nowMs) {
  const diff = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
  const h = String(Math.floor(diff / 3600)).padStart(2, "0");
  const m = String(Math.floor((diff % 3600) / 60)).padStart(2, "0");
  const s = String(diff % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

export function AgentStack({
  snapshot,
  job,
  report,
  offline,
  replaying,
  focusedIndex,
  onFocusIndex,
  onOpenAgent,
  onStartReplay,
  onStartSample,
  onCancel,
  onOpenConnect,
  onOpenReport
}) {
  const sceneRef = useRef(null);
  const wheelLockRef = useRef(0);
  const dragStartRef = useRef(null);
  const focusedRef = useRef(focusedIndex);
  focusedRef.current = focusedIndex;
  const tiltRafRef = useRef(0);
  const tiltTargetRef = useRef({ rx: 0, ry: 0, sx: 0 });
  const focusedCardRef = useRef(null);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth <= 960 : false
  );
  const [nowMs, setNowMs] = useState(() => Date.now());

  const isLive = Boolean(job && ["scheduled", "queued", "running"].includes(job.status));
  const focusedAgent = GLASS_AGENTS[focusedIndex] || GLASS_AGENTS[0];
  const focusedStatus = getAgentStatus(focusedAgent.id, snapshot, job);
  const focusedMetric = getAgentMetric(focusedAgent.id, snapshot, report);
  const focusedReadout = useMemo(
    () => getAgentReadout(focusedAgent, snapshot, job),
    [focusedAgent, snapshot, job]
  );

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth <= 960);
    window.addEventListener("resize", onResize, { passive: true });
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    if (job?.status !== "scheduled") return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [job?.status]);

  // Reset CSS sheen tilt when focus switches
  useEffect(() => {
    if (focusedCardRef.current) {
      focusedCardRef.current.style.setProperty("--sheen-x", "0%");
    }
  }, [focusedIndex]);

  useEffect(() => () => {
    if (tiltRafRef.current) cancelAnimationFrame(tiltRafRef.current);
  }, []);

  // Stable keyboard listener using ref so listeners never churn during swipes
  useEffect(() => {
    const onKey = e => {
      if (["INPUT", "TEXTAREA", "SELECT"].includes(e.target?.tagName)) return;
      const cur = focusedRef.current;
      if (e.key === "ArrowDown" || e.key === "ArrowRight") {
        e.preventDefault();
        onFocusIndex((cur + 1) % GLASS_AGENTS.length, true);
      } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
        e.preventDefault();
        onFocusIndex((cur - 1 + GLASS_AGENTS.length) % GLASS_AGENTS.length, true);
      } else if (e.key >= "1" && e.key <= "5") {
        onFocusIndex(Number(e.key) - 1, true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onFocusIndex]);

  const handleWheel = e => {
    if (Math.abs(e.deltaY) < 12) return;
    const now = Date.now();
    if (now - wheelLockRef.current < 240) return;
    wheelLockRef.current = now;
    const step = e.deltaY > 0 ? 1 : -1;
    onFocusIndex((focusedRef.current + step + GLASS_AGENTS.length) % GLASS_AGENTS.length, true);
  };

  const sceneSizeRef = useRef({ left: 0, top: 0, width: 1, height: 1 });

  useEffect(() => {
    const el = sceneRef.current;
    if (!el) return;
    const syncRect = () => {
      const r = el.getBoundingClientRect();
      sceneSizeRef.current = { left: r.left, top: r.top, width: Math.max(1, r.width), height: Math.max(1, r.height) };
    };
    syncRect();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(syncRect) : null;
    ro?.observe(el);
    window.addEventListener("resize", syncRect, { passive: true });
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", syncRect);
    };
  }, []);

  // ZERO React re-renders AND ZERO getBoundingClientRect() on pointermove
  const handlePointerMove = e => {
    if (!focusedCardRef.current) return;
    const r = sceneSizeRef.current;
    const nx = (e.clientX - r.left) / r.width - 0.5;
    tiltTargetRef.current = { rx: 0, ry: 0, sx: nx * 24 };
    if (!tiltRafRef.current) {
      tiltRafRef.current = requestAnimationFrame(() => {
        tiltRafRef.current = 0;
        const el = focusedCardRef.current;
        if (!el) return;
        el.style.setProperty("--sheen-x", `${tiltTargetRef.current.sx.toFixed(1)}%`);
      });
    }
  };

  const handlePointerLeave = () => {
    if (focusedCardRef.current) {
      focusedCardRef.current.style.setProperty("--sheen-x", "0%");
    }
  };

  const handlePointerDown = e => {
    dragStartRef.current = e.clientY;
  };

  const handlePointerUp = e => {
    if (dragStartRef.current == null) return;
    const dy = e.clientY - dragStartRef.current;
    dragStartRef.current = null;
    if (Math.abs(dy) > 42) {
      const step = dy < 0 ? 1 : -1;
      onFocusIndex((focusedRef.current + step + GLASS_AGENTS.length) % GLASS_AGENTS.length, true);
    }
  };

  const totalLogs = (snapshot?.logs?.[focusedAgent.id] || []).length;
  const dotClass = focusedStatus.key === "active"
    ? "live-dot is-active"
    : focusedStatus.key === "done"
      ? "live-dot is-info"
      : focusedStatus.key === "failed"
        ? "live-dot is-warn"
        : "live-dot is-idle";

  return (
    <main className="stack-viewport" aria-label="FlakeClinic 3D glass agent stack">
      <section
        ref={sceneRef}
        className="stack-scene"
        aria-label="Scroll or use arrow keys to browse the five FlakeClinic agents"
        onWheel={handleWheel}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
      >
        <div className="stack-arc">
          {GLASS_AGENTS.map((agent, index) => {
            const delta = wrapDelta(index, focusedIndex, GLASS_AGENTS.length);
            const abs = Math.abs(delta);
            const focused = delta === 0;
            const status = getAgentStatus(agent.id, snapshot, job);
            const metric = getAgentMetric(agent.id, snapshot, report);
            const yGap = isMobile ? 205 : 318;
            const translateY = delta * yGap;
            const translateX = isMobile ? 0 : -abs * 18 + (focused ? 6 : -10);
            const translateZ = -abs * (isMobile ? 160 : 140);
            const rotateX = delta * (isMobile ? 14 : 20);
            const rotateY = isMobile ? 0 : 15;
            const rotateZ = delta * -2.2;
            const scale = focused ? 1 : abs === 1 ? 0.82 : 0.68;
            const opacity = focused ? 1 : abs === 1 ? (isMobile ? 0.42 : 0.84) : (isMobile ? 0 : 0.22);

            const transform = `perspective(1300px) translate3d(${translateX}px, ${translateY}px, ${translateZ}px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) rotateZ(${rotateZ}deg) scale(${scale})`;

            return (
              <button
                key={agent.id}
                ref={focused ? focusedCardRef : null}
                type="button"
                className={focused ? "optical-slab agent-slab is-focused" : "optical-slab agent-slab"}
                style={{
                  "--prism-a": agent.prism[0],
                  "--prism-b": agent.prism[1],
                  "--prism-c": agent.prism[2],
                  zIndex: 20 - abs * 4,
                  opacity,
                  transform,
                  pointerEvents: abs <= (isMobile ? 1 : 2) ? "auto" : "none"
                }}
                onClick={() => {
                  if (focused) onOpenAgent(agent.id);
                  else onFocusIndex(index, true);
                }}
                aria-label={`${agent.name} (${status.label}). ${focused ? "Click to open live agent view." : "Click to focus."}`}
                aria-pressed={focused}
              >
                <span className="slab-sheen" aria-hidden="true" />
                <div className="slab-top">
                  <span className="tabular">{agent.index}</span>
                  <span className="slab-state">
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

                <div className="slab-visual">
                  <AgentVisual
                    agentId={agent.id}
                    snapshot={snapshot}
                    report={report}
                    active={status.key === "active"}
                    compact
                    focused={focused}
                  />
                </div>

                <div className="slab-bottom">
                  <span className="slab-name">{agent.shortName}</span>
                  <div className="slab-meta">
                    <span>{agent.engine}</span>
                    <span className="tabular">{metric}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <span className="stack-leader" aria-hidden="true" />
      </section>

      <aside className="stack-readout" aria-live="polite">
        <motion.div
          key={focusedAgent.id}
          initial={{ opacity: 0.4, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        >
            <div className="readout-eyebrow">
              <span className="tabular">{focusedAgent.index}</span>
              <span className="sep">/</span>
              <span>{focusedAgent.discipline}</span>
              <span className="sep">/</span>
              <span className="inline-flex items-center gap-1.5" style={{ color: "var(--ink)" }}>
                <span className={dotClass} />
                {focusedStatus.label}
              </span>
            </div>

            <h1 className="readout-title">{focusedAgent.shortName}</h1>
            <p className="readout-copy">{focusedReadout}</p>

            <div className="readout-stats">
              <div className="readout-stat">
                <span>Station</span>
                <strong>{focusedAgent.station}</strong>
              </div>
              <div className="readout-stat">
                <span>Signal</span>
                <strong className="tabular">{focusedMetric}</strong>
              </div>
              <div className="readout-stat">
                <span>Events</span>
                <strong className="tabular">{totalLogs}</strong>
              </div>
            </div>

            <div className="readout-actions">
              <button
                type="button"
                className="glass-btn is-solid"
                onClick={() => onOpenAgent(focusedAgent.id)}
              >
                Open agent
                <Icon name="right" size={15} />
              </button>

              {job?.status === "completed" ? (
                <button type="button" className="glass-btn" onClick={onOpenReport}>
                  Morning report
                </button>
              ) : !isLive && !replaying ? (
                <button type="button" className="glass-btn" onClick={onStartReplay}>
                  Preview shift
                </button>
              ) : null}

              {!offline && !isLive && (
                <button type="button" className="quiet-link" onClick={onOpenConnect}>
                  Connect repo
                </button>
              )}
            </div>
          </motion.div>
      </aside>

      <footer className="bottom-rail" aria-label="Agent index and shift controls">
        <div className="index-rail" role="tablist" aria-label="Jump to agent">
          {GLASS_AGENTS.map((agent, idx) => (
            <button
              key={agent.id}
              type="button"
              role="tab"
              aria-selected={idx === focusedIndex}
              className={idx === focusedIndex ? "index-pip is-active" : "index-pip"}
              onClick={() => onFocusIndex(idx, true)}
            >
              <span className="tabular">{agent.index}</span>
            </button>
          ))}
        </div>

        <div className="rail-controls">
          {isLive ? (
            <>
              <span className="inline-flex items-center gap-2 rail-caption">
                <span className="live-dot is-active" />
                {job.status === "scheduled"
                  ? `Starts in ${formatCountdown(job.startAt, nowMs)}`
                  : `${job.repo} · ${snapshot.lastStage || job.status}`}
              </span>
              <button type="button" className="glass-btn is-danger" onClick={() => onCancel(job.id)}>
                Cancel shift
              </button>
            </>
          ) : replaying ? (
            <span className="inline-flex items-center gap-2 rail-caption">
              <span className="live-dot is-active" />
              Replaying live choreography…
            </span>
          ) : (
            <>
              <span className="rail-caption">
                {job?.status === "completed"
                  ? `Completed · ${job.repo}`
                  : offline
                    ? "Offline showcase preview"
                    : "Scroll to browse · Ready for shift"}
              </span>
              {job?.status === "completed" ? (
                <button type="button" className="glass-btn is-solid" onClick={onOpenReport}>
                  Open Morning Report
                </button>
              ) : !offline ? (
                <button type="button" className="glass-btn" onClick={onStartSample}>
                  Run sample shift
                </button>
              ) : (
                <button type="button" className="glass-btn" onClick={onOpenReport}>
                  View report
                </button>
              )}
            </>
          )}
        </div>
      </footer>
    </main>
  );
}
