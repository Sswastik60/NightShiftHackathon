import { StrictMode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import "@fontsource-variable/inter/wght.css";
import "./glass.css";
import { GLASS_AGENTS } from "./agentMeta.js";
import { DEMO_REPLAY_TIMELINE, deriveClinicSnapshot } from "./pixelClinic.js";
import { AmbientField } from "./GlassShaders.jsx";
import { AgentStack } from "./AgentStack.jsx";
import { AgentDossier } from "./AgentDossier.jsx";
import { Report } from "./Report.jsx";
import { CaseSheet } from "./CaseSheet.jsx";
import { ConnectPanel } from "./ConnectPanel.jsx";
import { readReport, readServerShift } from "./report.mjs";
import recording from "./recorded-shift.json";

const example = readReport(recording);

function parseRoute(hash) {
  if (!hash || hash === "#" || hash === "#street" || hash === "#clinic" || hash === "#agents") {
    return { view: "agents", agentId: null };
  }
  const agentMatch = hash.match(/^#agents\/(scout|diagnostician|surgeon|verifier|officer)$/);
  if (agentMatch) {
    return { view: "dossier", agentId: agentMatch[1] };
  }
  if (hash === "#connect") return { view: "connect", agentId: null };
  if (hash === "#report") return { view: "report", agentId: null };
  return { view: "agents", agentId: null };
}

function mergeEvents(existing, incoming) {
  if (!incoming?.length) return existing;
  const seen = new Set(existing.map(e => e.seq));
  const next = [...existing];
  for (const ev of incoming) {
    if (!seen.has(ev.seq)) {
      seen.add(ev.seq);
      next.push(ev);
    }
  }
  next.sort((a, b) => (a.seq || 0) - (b.seq || 0));
  return next;
}

function TopShell({ view, activeShift, latestDone, offline, replaying }) {
  const navView = view === "dossier" ? "agents" : view;
  const tabs = [
    { id: "agents", label: "Agents", href: "#agents", live: Boolean(activeShift || replaying) },
    ...(offline ? [] : [{ id: "connect", label: "Connect", href: "#connect" }]),
    { id: "report", label: "Report", href: "#report" }
  ];

  const statusText = activeShift
    ? activeShift.status === "scheduled"
      ? "SCHEDULED"
      : "SHIFT LIVE"
    : replaying
      ? "PREVIEW LIVE"
      : latestDone
        ? "READY FOR REVIEW"
        : offline
          ? "SHOWCASE"
          : "STANDBY";

  const dotClass = activeShift || replaying
    ? "live-dot is-active"
    : latestDone
      ? "live-dot is-info"
      : "live-dot is-idle";

  return (
    <header className="top-shell">
      <a className="brand-mark" href="#agents" aria-label="FlakeClinic home">
        <img src="./clinic.svg" width="28" height="28" alt="" />
        <span className="brand-word">FlakeClinic</span>
        <span className="brand-status">
          <span className={dotClass} />
          {statusText}
        </span>
      </a>

      <nav className="pill-nav" aria-label="Primary navigation">
        {!offline && (
          <a href="/?from=app" className="pill-tab pill-home" title="Back to landing page" aria-label="Back to landing page">
            <span className="pill-label">←<span className="pill-home-text"> Home</span></span>
          </a>
        )}
        {tabs.map(tab => {
          const current = navView === tab.id;
          return (
            <a
              key={tab.id}
              href={tab.href}
              className="pill-tab"
              aria-current={current ? "page" : undefined}
            >
              {current && (
                <motion.span
                  className="pill-active-bg"
                  layoutId="nav-pill"
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                />
              )}
              <span className="pill-label">
                {tab.live && <span className="live-dot is-active" />}
                {tab.label}
              </span>
            </a>
          );
        })}
      </nav>
    </header>
  );
}

function BootReveal({ onDone }) {
  useEffect(() => {
    const id = setTimeout(onDone, 780);
    return () => clearTimeout(id);
  }, [onDone]);

  return (
    <motion.div
      className="boot-overlay"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.34, ease: "easeOut" }}
      aria-hidden="true"
    >
      <div className="boot-track">
        <motion.div
          className="boot-line"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.62, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>
    </motion.div>
  );
}

function App() {
  const [route, setRoute] = useState(() => parseRoute(location.hash));
  const [imported, setImported] = useState(null);
  const [selectedSuite, setSelectedSuite] = useState(null);
  const [serverState, setServerState] = useState(null);
  const [offline, setOffline] = useState(false);
  const [selectedShiftId, setSelectedShiftId] = useState(null);
  const [shiftCache, setShiftCache] = useState({});
  const [liveEvents, setLiveEvents] = useState([]);
  const [replayEvents, setReplayEvents] = useState([]);
  const [replaying, setReplaying] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(0);
  const [manualFocus, setManualFocus] = useState(false);
  const [showBoot, setShowBoot] = useState(() => {
    if (typeof window === "undefined") return false;
    return !window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  });
  const [urlError] = useState(() => new URLSearchParams(location.search).get("error") || "");
  const csrfRef = useRef("");
  const initialRouted = useRef(false);

  const apiFetch = useCallback(async (url, opts = {}) => {
    const headers = { ...(opts.headers || {}) };
    if (opts.method === "POST") {
      headers["content-type"] = "application/json";
      headers["x-clinic-csrf"] = csrfRef.current;
    }
    const res = await fetch(url, { credentials: "same-origin", ...opts, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Request failed.");
    return data;
  }, []);

  const loadShiftDetails = useCallback(async id => {
    if (!id) return null;
    const detail = await apiFetch("/api/shifts/" + encodeURIComponent(id));
    setShiftCache(prev => ({ ...prev, [id]: detail }));
    return detail;
  }, [apiFetch]);

  const reloadState = useCallback(async () => {
    try {
      const data = await apiFetch("/api/state");
      csrfRef.current = data.csrf || "";
      setServerState(data);
      setOffline(false);

      const active = data.shifts?.find(s => ["scheduled", "queued", "running"].includes(s.status));
      const latestCompleted = data.shifts?.find(s => s.status === "completed");

      if (active) await loadShiftDetails(active.id);
      else if (latestCompleted) await loadShiftDetails(latestCompleted.id);

      // Option A: After a completed shift, automatically land on Morning Report when no hash is set
      if (!initialRouted.current) {
        initialRouted.current = true;
        const emptyHash = !location.hash || location.hash === "#";
        if (emptyHash) {
          if (active) {
            location.hash = "#agents";
            setRoute({ view: "agents", agentId: null });
          } else if (latestCompleted) {
            setSelectedShiftId(latestCompleted.id);
            location.hash = "#report";
            setRoute({ view: "report", agentId: null });
          }
        } else if (latestCompleted) {
          setSelectedShiftId(latestCompleted.id);
        }
      } else if (!selectedShiftId && latestCompleted) {
        setSelectedShiftId(latestCompleted.id);
      }
      return data;
    } catch {
      setOffline(true);
      return null;
    }
  }, [apiFetch, loadShiftDetails, selectedShiftId]);

  useEffect(() => {
    reloadState();
  }, [reloadState]);

  useEffect(() => {
    const onHash = () => {
      setRoute(parseRoute(location.hash));
      setSelectedSuite(null);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const activeShift = serverState?.shifts?.find(s => ["scheduled", "queued", "running"].includes(s.status)) || null;
  const activeShiftId = activeShift?.id || null;
  const latestDone = serverState?.shifts?.find(s => s.status === "completed") || null;

  // Live SSE event stream
  useEffect(() => {
    if (!activeShiftId || offline) return;
    setLiveEvents([]);
    setReplaying(false);
    setManualFocus(false);
    const es = new EventSource("/api/shifts/" + encodeURIComponent(activeShiftId) + "/events");
    es.onmessage = async message => {
      try {
        const payload = JSON.parse(message.data);
        if (payload.backlog) setLiveEvents(prev => mergeEvents(prev, payload.backlog));
        if (payload.event) setLiveEvents(prev => mergeEvents(prev, [payload.event]));
        if (payload.job) {
          setServerState(prev => {
            if (!prev) return prev;
            const exists = prev.shifts.some(s => s.id === payload.job.id);
            const shifts = exists
              ? prev.shifts.map(s => (s.id === payload.job.id ? payload.job : s))
              : [payload.job, ...prev.shifts];
            return { ...prev, shifts };
          });
          if (["completed", "failed", "cancelled"].includes(payload.job.status)) {
            es.close();
            await loadShiftDetails(payload.job.id);
            if (payload.job.status === "completed") {
              setSelectedShiftId(payload.job.id);
              setImported(null);
              // Option A: automatically hand over to Morning Report when a live shift completes
              location.hash = "#report";
              setRoute({ view: "report", agentId: null });
            }
          }
        }
      } catch {
        // Ignore heartbeat/malformed SSE frames
      }
    };
    return () => es.close();
  }, [activeShiftId, offline, loadShiftDetails]);

  // Interactive Choreography Replay when idle/offline
  useEffect(() => {
    if (!replaying) return;
    setReplayEvents([]);
    setManualFocus(false);
    const timers = DEMO_REPLAY_TIMELINE.map((ev, idx) =>
      setTimeout(() => {
        setReplayEvents(prev => [...prev, { ...ev, seq: idx + 1, at: Date.now() }]);
        if (ev.stage === "completed") setReplaying(false);
      }, ev.delayMs)
    );
    return () => timers.forEach(clearTimeout);
  }, [replaying]);

  const effectiveReportShiftId = selectedShiftId === undefined ? latestDone?.id : selectedShiftId;
  const selectedShiftJob = effectiveReportShiftId ? shiftCache[effectiveReportShiftId] : null;
  const serverReport = selectedShiftJob ? readServerShift(selectedShiftJob) : null;
  const report = imported ?? serverReport ?? example;
  const isExample = !imported && !serverReport;

  const isLive = Boolean(activeShift);
  const clinicJob = activeShift
    ? (shiftCache[activeShift.id] || activeShift)
    : replaying
      ? {
          status: replayEvents[replayEvents.length - 1]?.stage === "completed" ? "completed" : "running",
          repo: "FlakeClinic / Preview Shift",
          branch: "main"
        }
      : latestDone
        ? (shiftCache[latestDone.id] || latestDone)
        : null;

  const clinicEvents = isLive
    ? liveEvents
    : replaying
      ? replayEvents
      : (clinicJob?.events?.length ? clinicJob.events : replayEvents);

  const snapshot = useMemo(
    () => deriveClinicSnapshot(clinicEvents, clinicJob),
    [clinicEvents, clinicJob]
  );

  // Auto-follow active agent in the 3D stack during live shifts / preview replay
  useEffect(() => {
    if ((!isLive && !replaying) || manualFocus || !snapshot.activeAgent) return;
    const idx = GLASS_AGENTS.findIndex(a => a.id === snapshot.activeAgent);
    if (idx >= 0) setFocusedIndex(idx);
  }, [isLive, replaying, manualFocus, snapshot.activeAgent]);

  useEffect(() => {
    const titles = {
      agents: "FlakeClinic — Night Shift",
      dossier: "Agent Dossier — FlakeClinic",
      connect: "Connect Repository — FlakeClinic",
      report: "Morning Report — FlakeClinic"
    };
    document.title = titles[route.view] || "FlakeClinic";
  }, [route.view]);

  const handleFocusIndex = useCallback((idx, isManual = false) => {
    setFocusedIndex(idx);
    if (isManual) setManualFocus(true);
  }, []);

  async function handleSelectShift(shiftId) {
    setImported(null);
    setSelectedShiftId(shiftId);
    if (shiftId && !shiftCache[shiftId]) {
      await loadShiftDetails(shiftId).catch(() => {});
    }
  }

  async function handleShiftCreated(job) {
    setShiftCache(prev => ({ ...prev, [job.id]: job }));
    setServerState(prev =>
      prev ? { ...prev, shifts: [job, ...prev.shifts.filter(s => s.id !== job.id)] } : prev
    );
    setLiveEvents([]);
    setManualFocus(false);
    setFocusedIndex(0);
    location.hash = "#agents";
    setRoute({ view: "agents", agentId: null });
  }

  async function handleCancelShift(id) {
    await apiFetch("/api/shifts/" + encodeURIComponent(id) + "/cancel", {
      method: "POST",
      body: JSON.stringify({})
    });
    // Wait briefly until the server finishes unwinding/cancelling the active worker
    for (let i = 0; i < 10; i++) {
      const data = await reloadState();
      const stillActive = data?.shifts?.some(
        s => s.id === id && ["scheduled", "queued", "running"].includes(s.status)
      );
      if (!stillActive) break;
      await new Promise(r => setTimeout(r, 400));
    }
  }

  async function handleStartSample() {
    if (offline) {
      setReplaying(true);
      return;
    }
    try {
      const job = await apiFetch("/api/shifts", {
        method: "POST",
        body: JSON.stringify({ demo: true })
      });
      await handleShiftCreated(job);
    } catch {
      location.hash = "#connect";
    }
  }

  async function handleReview(test, action) {
    if (!report?.shiftId) return;
    const updated = await apiFetch("/api/shifts/" + encodeURIComponent(report.shiftId) + "/review", {
      method: "POST",
      body: JSON.stringify({ candidate: test.id, action, commitSha: test.commit })
    });
    setShiftCache(prev => ({ ...prev, [updated.id]: updated }));
    const nextReport = readServerShift(updated);
    const updatedTest = nextReport?.tests.find(t => t.id === test.id);
    if (updatedTest) {
      setSelectedSuite(updatedTest);
    }
  }

  return (
    <MotionConfig reducedMotion="user">
      <AmbientField />
      <AnimatePresence>
        {showBoot && <BootReveal onDone={() => setShowBoot(false)} />}
      </AnimatePresence>

      <TopShell
        view={route.view}
        activeShift={activeShift}
        latestDone={latestDone}
        offline={offline}
        replaying={replaying}
      />

      <div className="app-stage">
        {route.view === "agents" && (
          <AgentStack
            snapshot={snapshot}
            job={clinicJob}
            report={report}
            offline={offline}
            replaying={replaying}
            focusedIndex={focusedIndex}
            onFocusIndex={handleFocusIndex}
            onOpenAgent={id => {
              location.hash = `#agents/${id}`;
              setRoute({ view: "dossier", agentId: id });
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            onStartReplay={() => setReplaying(true)}
            onStartSample={handleStartSample}
            onCancel={handleCancelShift}
            onOpenConnect={() => { location.hash = "#connect"; }}
            onOpenReport={() => { location.hash = "#report"; }}
          />
        )}

        {route.view === "dossier" && (
          <AgentDossier
            agentId={route.agentId || "scout"}
            snapshot={snapshot}
            job={clinicJob}
            report={report}
            onBack={() => {
              location.hash = "#agents";
              setRoute({ view: "agents", agentId: null });
            }}
            onSelectAgent={id => {
              location.hash = `#agents/${id}`;
              setRoute({ view: "dossier", agentId: id });
            }}
            onOpenSuite={setSelectedSuite}
            onOpenReport={() => { location.hash = "#report"; }}
          />
        )}

        {route.view === "connect" && (
          <ConnectPanel
            state={serverState}
            offline={offline}
            urlError={urlError}
            apiFetch={apiFetch}
            onReloadState={reloadState}
            onShiftCreated={handleShiftCreated}
            onCancelShift={handleCancelShift}
            onOpenAgents={() => { location.hash = "#agents"; }}
            onOpenReport={() => { location.hash = "#report"; }}
          />
        )}

        {route.view === "report" && (
          <Report
            report={report}
            isExample={isExample}
            shifts={serverState?.shifts || []}
            selectedShiftId={imported ? null : effectiveReportShiftId}
            onSelectShift={handleSelectShift}
            onReport={next => {
              if (next) setSelectedShiftId(null);
              setImported(next);
            }}
            onOpenSuite={setSelectedSuite}
            onOpenAgents={() => { location.hash = "#agents"; }}
          />
        )}
      </div>

      {selectedSuite && (
        <CaseSheet
          test={selectedSuite}
          report={report}
          isExample={isExample}
          onReview={handleReview}
          onClose={() => setSelectedSuite(null)}
          onOpenReport={() => { location.hash = "#report"; }}
        />
      )}
    </MotionConfig>
  );
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>
);
