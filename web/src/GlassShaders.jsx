import { useEffect, useRef } from "react";

function useReducedMotion() {
  return typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
}

/**
 * Ultra-light obsidian starfield/dust canvas:
 * - Redraws on every resize even under prefers-reduced-motion (never blank!)
 * - Pauses automatically when tab is hidden
 */
export function AmbientField() {
  const ref = useRef(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let raf = 0;
    let mx = 0;
    let my = 0;
    let tx = 0;
    let ty = 0;
    let active = true;

    const buckets = [
      "rgba(225, 234, 246, 0.12)",
      "rgba(225, 234, 246, 0.20)",
      "rgba(225, 234, 246, 0.30)"
    ];
    const count = 66;
    const motes = Array.from({ length: count }, (_, i) => {
      const seed = (i * 9301 + 49297) % 233280;
      const r1 = seed / 233280;
      const r2 = ((i * 7919 + 12347) % 10000) / 10000;
      const r3 = ((i * 3571 + 7829) % 10000) / 10000;
      return {
        x: r1,
        y: r2,
        size: r3 > 0.72 ? 2 : 1.35,
        bucket: r3 > 0.72 ? 2 : r3 > 0.36 ? 1 : 0,
        speed: 0.000018 + r3 * 0.000038,
        depth: 0.4 + r3 * 0.7
      };
    });

    const paint = t => {
      ctx.clearRect(0, 0, width, height);
      for (let b = 0; b < buckets.length; b++) {
        ctx.fillStyle = buckets[b];
        for (let i = 0; i < count; i++) {
          const m = motes[i];
          if (m.bucket !== b) continue;
          const y = ((m.y - t * m.speed) % 1 + 1) % 1;
          const px = m.x * width - mx * m.depth;
          const py = y * height - my * m.depth;
          ctx.fillRect(px, py, m.size, m.size);
        }
      }
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      paint(0);
    };
    resize();

    if (reduced) {
      window.addEventListener("resize", resize, { passive: true });
      return () => window.removeEventListener("resize", resize);
    }

    const onPointer = e => {
      tx = (e.clientX / Math.max(1, width) - 0.5) * 14;
      ty = (e.clientY / Math.max(1, height) - 0.5) * 10;
    };
    const onVisibility = () => {
      active = document.visibilityState === "visible";
      if (active && !raf) raf = requestAnimationFrame(draw);
    };

    window.addEventListener("resize", resize, { passive: true });
    window.addEventListener("pointermove", onPointer, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);

    let lastFrame = 0;
    const draw = t => {
      raf = 0;
      if (!active) return;
      if (t - lastFrame >= 32) {
        lastFrame = t;
        mx += (tx - mx) * 0.08;
        my += (ty - my) * 0.08;
        paint(t);
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);

    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [reduced]);

  return <canvas ref={ref} className="ambient-canvas" aria-hidden="true" />;
}

/* -------------------------------------------------------------------------- */
/* Crisp Inline SVG Instrument Visuals                                        */
/* - Immune to canvas ResizeObserver wipes                                    */
/* - Immune to prefers-reduced-motion blanking                                */
/* - Immune to Brave Shields canvas blockers                                  */
/* - Razor-sharp at every DPR and zoom level                                  */
/* -------------------------------------------------------------------------- */

function ScoutSVG({ snapshot, active, compact }) {
  const logs = snapshot?.logs?.scout || [];
  const huntLogs = logs.filter(e => e.stage === "hunt" || e.stage === "recheck");
  const w = compact ? 220 : 680;
  const h = compact ? 180 : 240;
  const padX = compact ? 16 : 36;
  const midY = h * 0.52;
  const cols = compact ? 18 : 34;
  const gap = compact ? 4 : 5;
  const usableW = w - padX * 2;
  const barW = Math.max(3, (usableW - gap * (cols - 1)) / cols);

  return (
    <svg
      className={active ? "agent-svg is-active" : "agent-svg"}
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
    >
      <line x1={padX} y1={midY} x2={w - padX} y2={midY} stroke="rgba(255,255,255,0.1)" strokeWidth="1" />
      {Array.from({ length: cols }, (_, i) => {
        const ev = huntLogs[huntLogs.length - cols + i];
        const x = padX + i * (barW + gap);
        const env = Math.sin(((i + 0.5) / cols) * Math.PI);
        const fallbackH = (compact ? 14 : 20) + env * (compact ? 38 : 54) * (i % 3 === 0 ? 1 : 0.72);
        if (ev) {
          const barH = (compact ? 24 : 38) + (i % 4) * (compact ? 6 : 8);
          return (
            <rect
              key={i}
              x={x}
              y={ev.ok ? midY - barH : midY}
              width={barW}
              height={barH}
              rx={1.5}
              fill={ev.ok ? "rgba(110, 242, 230, 0.9)" : "rgba(245, 186, 92, 0.92)"}
            />
          );
        }
        return (
          <rect
            key={i}
            x={x}
            y={midY - fallbackH * 0.5}
            width={barW}
            height={fallbackH}
            rx={1.5}
            fill={`rgba(120, 243, 234, ${(0.22 + env * 0.45).toFixed(2)})`}
            className="svg-bar-pulse"
            style={{ animationDelay: `${(i * 0.08).toFixed(2)}s` }}
          />
        );
      })}
      <line
        x1={padX}
        y1={compact ? 22 : 34}
        x2={padX}
        y2={h - (compact ? 22 : 34)}
        stroke="rgba(110, 242, 230, 0.65)"
        strokeWidth="1.5"
        className="svg-sweep"
        style={{ "--sweep-dist": `${usableW}px` }}
      />
      {!compact && (
        <>
          <text x={padX} y={24} className="svg-kicker">DOCKER ISOLATED · --NETWORK=NONE</text>
          <text x={padX} y={h - 14} className="svg-kicker">
            {huntLogs.length ? `${huntLogs.length} ITERATIONS LOGGED` : "STANDBY SWEEP"}
          </text>
        </>
      )}
    </svg>
  );
}

function DiagnosticianSVG({ snapshot, active, compact }) {
  const logs = snapshot?.logs?.diagnostician || [];
  const w = compact ? 220 : 680;
  const h = compact ? 180 : 240;
  const cy = h * 0.52;
  const nodeCount = Math.min(5, Math.max(3, logs.length || 3));

  const wave = (amp, freq, phase) => {
    const pts = [];
    for (let x = 0; x <= w; x += compact ? 8 : 12) {
      const env = Math.sin((x / w) * Math.PI);
      const y = cy + Math.sin(x * freq + phase) * amp * env;
      pts.push(`${x === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return pts.join(" ");
  };

  return (
    <svg
      className={active ? "agent-svg is-active" : "agent-svg"}
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
    >
      {!compact && (
        <line x1={w * 0.5} y1={28} x2={w * 0.5} y2={h - 28} stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
      )}
      <path d={wave(h * 0.16, compact ? 0.032 : 0.015, 0.2)} fill="none" stroke="rgba(245, 186, 92, 0.92)" strokeWidth="2" className="svg-wave-a" />
      <path d={wave(h * 0.21, compact ? 0.044 : 0.019, 1.7)} fill="none" stroke="rgba(143, 233, 255, 0.48)" strokeWidth="1.2" className="svg-wave-b" />
      <path d={wave(h * 0.12, compact ? 0.056 : 0.025, 3.1)} fill="none" stroke="rgba(243, 168, 212, 0.36)" strokeWidth="1.1" className="svg-wave-c" />
      {Array.from({ length: nodeCount }, (_, i) => {
        const nx = w * (0.24 + (i / Math.max(1, nodeCount - 1)) * 0.52);
        const ny = cy + Math.sin(i * 1.9 + 0.5) * h * 0.12;
        return (
          <g key={i}>
            <circle cx={nx} cy={ny} r={compact ? 4.5 : 6.5} fill="none" stroke="rgba(255, 211, 122, 0.72)" strokeWidth="1.2" />
            <circle cx={nx} cy={ny} r={compact ? 1.8 : 2.4} fill="#ffd37a" />
          </g>
        );
      })}
      {!compact && (
        <>
          <text x={32} y={24} className="svg-kicker">STRICT JSON ROOT-CAUSE TRACE</text>
          <text x={32} y={h - 14} className="svg-kicker">
            {logs.length ? `${logs.length} DIAGNOSTIC PASS${logs.length === 1 ? "" : "ES"}` : "SPECTRUM READY"}
          </text>
        </>
      )}
    </svg>
  );
}

function SurgeonSVG({ active, compact }) {
  const w = compact ? 220 : 680;
  const h = compact ? 180 : 240;
  const padX = compact ? 16 : 36;
  const mainY = h * 0.68;
  const branchY = h * 0.34;
  const span = w - padX * 2;
  const splitX = padX + span * 0.15;
  const mergeX = padX + span * 0.85;
  const curveW = Math.min(compact ? 26 : 56, span * 0.2);
  const laneStart = splitX + curveW + 4;
  const laneEnd = mergeX - curveW - 4;
  const blockCount = compact ? 5 : 9;
  const branchPath = `M${padX},${mainY} L${splitX},${mainY} C${splitX + curveW * 0.55},${mainY} ${splitX + curveW * 0.45},${branchY} ${splitX + curveW},${branchY} L${mergeX - curveW},${branchY} C${mergeX - curveW * 0.45},${branchY} ${mergeX - curveW * 0.45},${mainY} ${mergeX},${mainY}`;

  return (
    <svg
      className={active ? "agent-svg is-active" : "agent-svg"}
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
    >
      <line x1={padX} y1={mainY} x2={w - padX} y2={mainY} stroke="rgba(244,246,249,0.28)" strokeWidth="2" />
      <path d={branchPath} fill="none" stroke="rgba(108, 240, 184, 0.88)" strokeWidth="2.2" strokeLinecap="round" />
      {Array.from({ length: blockCount }, (_, i) => {
        const bx = laneStart + i * ((laneEnd - laneStart) / blockCount);
        const add = i % 3 !== 1;
        const bw = compact ? 11 : 22;
        return (
          <rect
            key={i}
            x={bx}
            y={branchY + (add ? -14 : 9)}
            width={bw}
            height={3.5}
            rx={1.5}
            fill={add ? "rgba(91, 230, 167, 0.65)" : "rgba(255, 134, 134, 0.45)"}
          />
        );
      })}
      <circle cx={padX} cy={mainY} r={compact ? 3.5 : 4.5} fill="#f4f6f9" />
      <circle cx={splitX} cy={mainY} r={compact ? 3.5 : 4.5} fill="#f4f6f9" />
      <circle cx={mergeX} cy={mainY} r={compact ? 3.5 : 4.5} fill="rgba(244,246,249,0.34)" />
      <circle cx={(laneStart + laneEnd) * 0.5} cy={branchY} r={compact ? 11 : 15} fill="rgba(108,240,184,0.18)" className="svg-pulse-node" />
      <circle cx={(laneStart + laneEnd) * 0.5} cy={branchY} r={compact ? 4 : 5} fill="#6cf0b8" className="svg-pulse-node" />
      {!compact && (
        <>
          <text x={laneStart} y={branchY - 26} className="svg-kicker" style={{ fill: "rgba(108, 240, 184, 0.88)" }}>
            flakeclinic/cure-* (isolated worktree)
          </text>
          <text x={padX} y={mainY + 26} className="svg-kicker">
            main (untouched until human approval)
          </text>
        </>
      )}
    </svg>
  );
}

function VerifierSVG({ snapshot, active, compact }) {
  const w = compact ? 220 : 680;
  const h = compact ? 180 : 240;
  const cx = w * 0.5;
  const cy = h * 0.5;
  const r = compact ? 64 : 84;
  const ticks = 50;
  const proof = snapshot?.proofCounter;
  const sonarOk = snapshot?.sonarStatus === "ok";
  const filled = proof
    ? Math.round((proof.passed / Math.max(1, proof.total)) * ticks)
    : sonarOk
      ? ticks
      : 14;
  const centerLabel = proof ? `${proof.passed}/${proof.total}` : sonarOk ? "OK" : "50×";
  const subLabel = proof ? "PROOF PASS" : sonarOk ? "GATE PASSED" : "PROOF RIG";
  const onColor = sonarOk ? "rgba(91, 230, 167, 0.96)" : "rgba(126, 199, 255, 0.92)";

  return (
    <svg
      className={active ? "agent-svg is-active" : "agent-svg"}
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
    >
      <circle cx={cx} cy={cy} r={r * 0.72} fill="none" stroke="rgba(255,255,255,0.09)" strokeWidth="1" />
      <g className={proof || sonarOk ? undefined : "svg-dial-spin"} style={{ transformOrigin: `${cx}px ${cy}px` }}>
        {Array.from({ length: ticks }, (_, i) => {
          const angle = (i / ticks) * Math.PI * 2 - Math.PI / 2;
          const isOn = i < filled;
          const r0 = r * 0.84;
          const r1 = r * (isOn ? 1.03 : 0.96);
          return (
            <line
              key={i}
              x1={(cx + Math.cos(angle) * r0).toFixed(2)}
              y1={(cy + Math.sin(angle) * r0).toFixed(2)}
              x2={(cx + Math.cos(angle) * r1).toFixed(2)}
              y2={(cy + Math.sin(angle) * r1).toFixed(2)}
              stroke={isOn ? onColor : "rgba(255,255,255,0.14)"}
              strokeWidth={compact ? 1.8 : 2.2}
              strokeLinecap="round"
            />
          );
        })}
      </g>
      <text x={cx} y={cy - (compact ? 1 : 2)} textAnchor="middle" dominantBaseline="middle" className="svg-big-num" style={{ fontSize: compact ? 19 : 26 }}>
        {centerLabel}
      </text>
      <text x={cx} y={cy + (compact ? 18 : 24)} textAnchor="middle" dominantBaseline="middle" className="svg-kicker" style={{ fontSize: compact ? 8.5 : 10 }}>
        {subLabel}
      </text>
    </svg>
  );
}

function OfficerSVG({ snapshot, report, active, compact }) {
  const w = compact ? 220 : 680;
  const h = compact ? 180 : 240;
  const cx = w * 0.5;
  const cy = h * 0.72;
  const rx = compact ? 74 : 184;
  const ry = compact ? 66 : 96;
  const pct = report?.flaky > 0
    ? Math.max(0, Math.min(1, report.fixes / report.flaky))
    : snapshot?.status === "completed"
      ? 1
      : 0.38;

  const arcLen = Math.PI * (3 * (rx + ry) - Math.sqrt((3 * rx + ry) * (rx + 3 * ry))) * 0.5;
  const d = `M${cx - rx},${cy} A${rx},${ry} 0 0 1 ${cx + rx},${cy}`;
  const label = `${Math.round(pct * 100)}%`;

  return (
    <svg
      className={active ? "agent-svg is-active" : "agent-svg"}
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
    >
      <path d={d} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth={compact ? 3 : 4} strokeLinecap="round" />
      <path
        d={d}
        fill="none"
        stroke="rgba(182, 240, 234, 0.96)"
        strokeWidth={compact ? 3.2 : 4.2}
        strokeLinecap="round"
        strokeDasharray={arcLen}
        strokeDashoffset={arcLen * (1 - Math.max(0.06, pct))}
      />
      <text x={cx} y={cy - (compact ? 18 : 30)} textAnchor="middle" dominantBaseline="middle" className="svg-big-num" style={{ fontSize: compact ? 22 : 34 }}>
        {label}
      </text>
      <text x={cx} y={cy + (compact ? 10 : 14)} textAnchor="middle" dominantBaseline="middle" className="svg-kicker" style={{ fontSize: compact ? 8.5 : 10.5 }}>
        {snapshot?.status === "completed" ? "REPORT READY" : "HANDOVER ARC"}
      </text>
    </svg>
  );
}

export function AgentVisual({ agentId, snapshot, report, active = false, compact = false }) {
  if (agentId === "scout") return <ScoutSVG snapshot={snapshot} active={active} compact={compact} />;
  if (agentId === "diagnostician") return <DiagnosticianSVG snapshot={snapshot} active={active} compact={compact} />;
  if (agentId === "surgeon") return <SurgeonSVG active={active} compact={compact} />;
  if (agentId === "verifier") return <VerifierSVG snapshot={snapshot} active={active} compact={compact} />;
  return <OfficerSVG snapshot={snapshot} report={report} active={active} compact={compact} />;
}
