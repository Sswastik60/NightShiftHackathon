import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Icon } from "./shared.jsx";

function defaultTonightValue() {
  const now = new Date();
  const next = new Date(now);
  next.setHours(23, 0, 0, 0);
  if (next.getTime() <= now.getTime() + 5 * 60_000) {
    next.setDate(next.getDate() + 1);
  }
  const pad = n => String(n).padStart(2, "0");
  return `${next.getFullYear()}-${pad(next.getMonth() + 1)}-${pad(next.getDate())}T${pad(next.getHours())}:${pad(next.getMinutes())}`;
}

const runnerNames = {
  node: "Node.js test runner",
  vitest: "Vitest",
  jest: "Jest",
  pytest: "pytest",
  unsupported: "Unsupported framework"
};

export function ConnectPanel({
  state,
  offline,
  urlError,
  apiFetch,
  onReloadState,
  onShiftCreated,
  onCancelShift,
  onOpenAgents,
  onOpenReport
}) {
  const [sourceMode, setSourceMode] = useState("github");
  const [repos, setRepos] = useState([]);
  const [loadingRepos, setLoadingRepos] = useState(false);
  const [repoInput, setRepoInput] = useState("Sswastik60/NightShiftHackathon");
  const [branchMeta, setBranchMeta] = useState(null);
  const [selectedBranch, setSelectedBranch] = useState("");
  const [inspection, setInspection] = useState(null);
  const [selectedProjectKey, setSelectedProjectKey] = useState("");
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [repair, setRepair] = useState(true);
  const [scheduleMode, setScheduleMode] = useState("now");
  const [scheduledAt, setScheduledAt] = useState(defaultTonightValue);
  const [watchHours, setWatchHours] = useState(0);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState(urlError || "");
  const [manifestPost, setManifestPost] = useState(null);
  const manifestForm = useRef(null);

  const activeShift = state?.shifts?.find(s => ["scheduled", "queued", "running"].includes(s.status));
  const ai = state?.ai || null;
  const aiBlocked = Boolean(ai && (!ai.available || ai.blockedReason));

  useEffect(() => {
    if (aiBlocked && repair) setRepair(false);
  }, [aiBlocked, repair]);

  useEffect(() => {
    if (urlError) setError(urlError);
  }, [urlError]);

  useEffect(() => {
    if (!manifestPost || !manifestForm.current) return;
    manifestForm.current.submit();
  }, [manifestPost]);

  useEffect(() => {
    if (!state?.connected || offline) {
      setRepos([]);
      return;
    }
    let cancelled = false;
    setLoadingRepos(true);
    apiFetch("/api/github/repos")
      .then(data => {
        if (!cancelled) setRepos(data.repositories || []);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingRepos(false);
      });
    return () => { cancelled = true; };
  }, [state?.connected, offline, apiFetch]);

  async function startGitHubFlow(install = false) {
    setError("");
    setBusy(install ? "Opening GitHub installation…" : "Connecting GitHub…");
    try {
      const payload = await apiFetch("/api/github/start", {
        method: "POST",
        body: JSON.stringify({ install })
      });
      if (payload.manifest) {
        setManifestPost(payload);
        return;
      }
      if (payload.url) {
        window.location.assign(payload.url);
      }
    } catch (err) {
      setError(err.message);
      setBusy("");
    }
  }

  async function logout() {
    setError("");
    setBusy("Signing out…");
    try {
      await apiFetch("/api/logout", { method: "POST", body: JSON.stringify({}) });
      setRepos([]);
      setBranchMeta(null);
      setInspection(null);
      await onReloadState();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
    }
  }

  async function inspectBranch(repoName, branchName) {
    setBusy("Scanning test files…");
    setError("");
    try {
      const data = await apiFetch("/api/github/inspect", {
        method: "POST",
        body: JSON.stringify({ repo: repoName, branch: branchName })
      });
      setInspection(data);
      const firstSupported = data.projects.find(p => p.runner !== "unsupported") || data.projects[0];
      if (firstSupported) {
        setSelectedProjectKey(firstSupported.key);
        setSelectedFiles(firstSupported.files.slice(0, ai?.enforced ? ai.maxAiFiles : 20));
      } else {
        setSelectedProjectKey("");
        setSelectedFiles([]);
      }
    } catch (err) {
      setInspection(null);
      setError(err.message);
    } finally {
      setBusy("");
    }
  }

  async function loadRepository(overrideRepo) {
    const target = (overrideRepo ?? repoInput).trim();
    if (!target) {
      setError("Enter a GitHub repository URL or owner/repository.");
      return;
    }
    setRepoInput(target);
    setError("");
    setInspection(null);
    setBusy("Loading repository…");
    try {
      const meta = await apiFetch("/api/github/branches?repo=" + encodeURIComponent(target));
      setBranchMeta(meta);
      setSelectedBranch(meta.defaultBranch);
      await inspectBranch(meta.name, meta.defaultBranch);
    } catch (err) {
      setBranchMeta(null);
      setError(err.message);
      setBusy("");
    }
  }

  function selectProject(project) {
    setSelectedProjectKey(project.key);
    setSelectedFiles(project.files.slice(0, ai?.enforced ? ai.maxAiFiles : 20));
  }

  function toggleFile(file) {
    setSelectedFiles(prev =>
      prev.includes(file) ? prev.filter(f => f !== file) : [...prev, file].slice(0, 80)
    );
  }

  async function launchShift(demo) {
    setError("");
    setBusy(demo ? "Starting Sample API shift…" : "Starting Night Shift…");
    try {
      const now = Date.now();
      let startAt = now;
      if (scheduleMode === "later") {
        const parsed = Date.parse(scheduledAt);
        if (!Number.isFinite(parsed) || parsed <= now) {
          throw new Error("Choose a future start time for your scheduled shift.");
        }
        startAt = parsed;
      }
      const watchUntil = watchHours > 0 ? startAt + watchHours * 3600_000 : 0;

      let body;
      if (demo) {
        body = { demo: true, startAt, watchUntil };
      } else {
        const project = inspection?.projects?.find(p => p.key === selectedProjectKey);
        if (!branchMeta || !inspection || !project) {
          throw new Error("Load and inspect a repository branch first.");
        }
        if (project.runner === "unsupported") {
          throw new Error("This project uses a test framework not yet supported by the isolated worker.");
        }
        if (selectedFiles.length === 0) {
          throw new Error("Select at least one test file to scan.");
        }
        body = {
          demo: false,
          repo: branchMeta.name,
          branch: selectedBranch,
          sha: inspection.sha,
          project: project.key,
          runner: project.runner,
          files: selectedFiles,
          repair,
          startAt,
          watchUntil
        };
      }

      const job = await apiFetch("/api/shifts", {
        method: "POST",
        body: JSON.stringify(body)
      });
      await onShiftCreated(job);
    } catch (err) {
      setError(err.message);
      if (/already have a shift/i.test(err.message)) {
        await onReloadState?.();
      }
    } finally {
      setBusy("");
    }
  }

  async function cancelActive() {
    if (!activeShift || !onCancelShift) return;
    setError("");
    setBusy("Ending shift…");
    try {
      await onCancelShift(activeShift.id);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
    }
  }

  const currentProject = inspection?.projects?.find(p => p.key === selectedProjectKey) || null;
  const overAiFileCap = Boolean(ai?.enforced && repair && selectedFiles.length > ai.maxAiFiles);

  return (
    <motion.main
      className="doc-page"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: "easeOut" }}
      aria-labelledby="connect-title"
    >
      {manifestPost && (
        <form ref={manifestForm} method="post" action={manifestPost.url} hidden>
          <input type="hidden" name="manifest" value={JSON.stringify(manifestPost.manifest)} />
        </form>
      )}

      <div className="doc-back-row">
        <button type="button" className="quiet-link" onClick={onOpenAgents}>
          <Icon name="back" size={14} /> View 3D Agents
        </button>
        {state?.user ? (
          <div className="flex flex-wrap items-center gap-3">
            <span className="status-pill" data-tone="green">
              <span className="live-dot" />@{state.user.login}
            </span>
            <button type="button" className="quiet-link" onClick={() => startGitHubFlow(true)} disabled={Boolean(busy)}>
              Add repos
            </button>
            <button type="button" className="quiet-link" onClick={logout} disabled={Boolean(busy)}>
              Disconnect
            </button>
          </div>
        ) : (
          <span
            className="status-pill"
            data-tone={offline ? "slate" : ai && !aiBlocked ? "green" : aiBlocked ? "amber" : "slate"}
          >
            <span className={ai && !aiBlocked ? "live-dot is-active" : "live-dot"} />
            {offline
              ? "Offline preview"
              : ai && !aiBlocked
                ? `Tirion AI Live · $${ai.perShiftUsdCap.toFixed(2)}/shift cap`
                : ai && !ai.available
                  ? "Detection Only (AI key unset)"
                  : ai?.blockedReason
                    ? "AI Cap Reached · Detection Open"
                    : state?.publicMode && !state?.local
                      ? "Public clinic ready"
                      : "Local clinic ready"}
          </span>
        )}
      </div>

      {/* Hero glass slab */}
      <article
        className="optical-slab optical-hero"
        style={{
          "--prism-a": "#2fb5a5",
          "--prism-b": "#4fd18b",
          "--prism-c": "#ff6f59"
        }}
      >
        <div className="optical-hero-inner hero-grid is-single">
          <div>
            <p className="hero-eyebrow">Night Shift Setup</p>
            <h1 id="connect-title" className="hero-title">Connect a repository</h1>
            <p className="hero-copy">
              Point FlakeClinic at any GitHub repository or the built-in Sample API. Tests execute inside an isolated
              container with zero host secrets, patches stay on review branches, and your Morning Report waits when you return.
            </p>
          </div>

          {offline && (
            <div className="notice-strip" role="status">
              <div>
                <strong>Running in standalone offline mode</strong>
                <p>Start the server (<code>npm run dev</code> or <code>npm start</code>) to connect live GitHub repositories.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="glass-btn is-solid" onClick={onOpenAgents}>Watch 3D Agents</button>
                <button type="button" className="glass-btn" onClick={onOpenReport}>View Report</button>
              </div>
            </div>
          )}

          {activeShift && (
            <div className="notice-strip" role="status">
              <div>
                <strong>Shift currently {activeShift.status}</strong>
                <p>{activeShift.repo} ({activeShift.branch}) · {activeShift.totalFiles} suites</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className="glass-btn is-danger"
                  disabled={Boolean(busy)}
                  onClick={cancelActive}
                >
                  {busy === "Ending shift…" ? "Ending shift…" : "End shift"}
                </button>
                <button type="button" className="glass-btn is-solid" onClick={onOpenAgents}>
                  Watch Live Agents <Icon name="right" size={14} />
                </button>
              </div>
            </div>
          )}
        </div>
      </article>

      {!offline && (
        <section className="editorial-section" aria-label="Target configuration">
          <div className="mode-switch" role="tablist" aria-label="Target source">
            <button
              type="button"
              role="tab"
              aria-selected={sourceMode === "github"}
              className={sourceMode === "github" ? "mode-tab is-active" : "mode-tab"}
              onClick={() => setSourceMode("github")}
            >
              GitHub repository
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={sourceMode === "demo"}
              className={sourceMode === "demo" ? "mode-tab is-active" : "mode-tab"}
              onClick={() => setSourceMode("demo")}
            >
              Sample API showcase
            </button>
          </div>

          {sourceMode === "github" ? (
            <div className="flex flex-col gap-4">
              <div className="setup-box flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="field-kicker">
                    {state?.connected ? "GitHub App connected" : "GitHub access"}
                  </p>
                  <p className="muted-note">
                    {state?.connected
                      ? "Choose an authorized repository below or scan any public owner/repo."
                      : "Connect GitHub for private repos and 1-click PRs, or scan any public repository below."}
                  </p>
                </div>
                {!state?.connected && (state?.local || state?.appConfigured) && (
                  <button
                    type="button"
                    className="glass-btn is-solid"
                    disabled={Boolean(busy)}
                    onClick={() => startGitHubFlow(false)}
                  >
                    {state?.appConfigured ? "Sign in with GitHub" : "Connect GitHub"}
                    <Icon name="external" size={14} />
                  </button>
                )}
              </div>

              {state?.connected && (
                <div className="setup-box">
                  <p className="field-kicker">Authorized repositories {loadingRepos ? "(loading…)" : ""}</p>
                  {repos.length > 0 ? (
                    <div className="repo-chip-grid">
                      {repos.map(repo => (
                        <button
                          key={repo.name}
                          type="button"
                          className={branchMeta?.name === repo.name ? "repo-chip-btn is-selected" : "repo-chip-btn"}
                          onClick={() => loadRepository(repo.name)}
                          disabled={Boolean(busy)}
                        >
                          <span>{repo.name}</span>
                          <small>{repo.private ? "Private" : "Public"} · {repo.canWrite ? "PR write" : "Read-only"}</small>
                        </button>
                      ))}
                    </div>
                  ) : !loadingRepos && (
                    <p className="muted-note">No repositories granted yet. Click Add repos above or paste a public repo below.</p>
                  )}
                </div>
              )}

              <form
                className="setup-box"
                onSubmit={e => {
                  e.preventDefault();
                  loadRepository();
                }}
              >
                <label htmlFor="repo-input" className="field-kicker block">Repository URL or owner/name</label>
                <div className="repo-input-row">
                  <input
                    id="repo-input"
                    type="text"
                    className="dark-input"
                    value={repoInput}
                    onChange={e => setRepoInput(e.target.value)}
                    placeholder="owner/repository or https://github.com/owner/repository"
                    disabled={Boolean(busy)}
                  />
                  <button type="submit" className="glass-btn is-solid" disabled={Boolean(busy)}>
                    {busy && busy.startsWith("Loading") ? "Scanning…" : "Scan repo"}
                  </button>
                </div>
              </form>

              {branchMeta && (
                <div className="setup-box">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <strong style={{ fontSize: 16 }}>{branchMeta.name}</strong>
                      <p className="muted-note" style={{ marginTop: 2 }}>
                        {branchMeta.private ? "Private repository" : "Public repository"} ·{" "}
                        {branchMeta.canWrite ? "PR creation enabled" : "Read-only analysis"}
                      </p>
                    </div>
                    <label className="flex items-center gap-2 text-xs text-slate-300">
                      <span className="font-mono uppercase tracking-wider text-slate-400">Branch</span>
                      <select
                        className="dark-select"
                        value={selectedBranch}
                        disabled={Boolean(busy)}
                        onChange={e => {
                          const b = e.target.value;
                          setSelectedBranch(b);
                          inspectBranch(branchMeta.name, b);
                        }}
                      >
                        {branchMeta.branches.map(b => (
                          <option key={b.name} value={b.name}>{b.name}</option>
                        ))}
                      </select>
                    </label>
                  </div>

                  {inspection && (
                    inspection.projects.length === 0 ? (
                      <p className="muted-note" style={{ marginTop: 14 }}>
                        No JS/TS or Python test suites were found on <code>{selectedBranch}</code>.
                      </p>
                    ) : (
                      <div style={{ marginTop: 16 }}>
                        <p className="field-kicker">Discovered test projects ({inspection.projects.length})</p>
                        <div className="repo-chip-grid">
                          {inspection.projects.map(proj => (
                            <button
                              key={proj.key}
                              type="button"
                              className={proj.key === selectedProjectKey ? "repo-chip-btn is-selected" : "repo-chip-btn"}
                              onClick={() => selectProject(proj)}
                            >
                              <span>{proj.dir || "Root /"}</span>
                              <small>{runnerNames[proj.runner] || proj.runner} · {proj.files.length}</small>
                            </button>
                          ))}
                        </div>

                        {currentProject && (
                          <div style={{ marginTop: 16 }}>
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                              <span className="font-mono">
                                {runnerNames[currentProject.runner]} · {selectedFiles.length} / {currentProject.files.length} selected
                              </span>
                              <span className="flex gap-3">
                                <button
                                  type="button"
                                  className="quiet-link"
                                  onClick={() => setSelectedFiles(currentProject.files.slice(0, 80))}
                                >
                                  Select all
                                </button>
                                <button
                                  type="button"
                                  className="quiet-link"
                                  onClick={() => setSelectedFiles([])}
                                >
                                  Clear
                                </button>
                              </span>
                            </div>
                            <div className="suite-checklist">
                              {currentProject.files.map(file => (
                                <label key={file} className="suite-check">
                                  <input
                                    type="checkbox"
                                    checked={selectedFiles.includes(file)}
                                    onChange={() => toggleFile(file)}
                                  />
                                  <span>{file}</span>
                                </label>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  )}
                </div>
              )}

              <div className="options-two-col">
                <div className="setup-box">
                  <p className="field-kicker">Repair behavior &amp; strict spend caps</p>
                  <label className="radio-row" style={aiBlocked ? { opacity: 0.55 } : undefined}>
                    <input
                      type="radio"
                      name="repair"
                      checked={repair}
                      disabled={aiBlocked}
                      onChange={() => setRepair(true)}
                    />
                    <span>
                      <strong>Diagnose &amp; Auto-Fix (Tirion)</strong> — isolated worktree patches gated by AST + SonarJS + {state?.defaults?.proof ?? 50}× proof
                    </span>
                  </label>
                  <label className="radio-row">
                    <input type="radio" name="repair" checked={!repair} onChange={() => setRepair(false)} />
                    <span><strong>Detection Only</strong> — stress-test in isolated Docker worker without invoking AI patches</span>
                  </label>

                  {ai && (
                    <div className="cap-strip" aria-label="AI auto-fix rate and spend limits">
                      <div className="cap-grid">
                        <div className="cap-item">
                          <span>Per-shift cap</span>
                          <strong className="tabular">${ai.perShiftUsdCap.toFixed(2)}</strong>
                        </div>
                        <div className="cap-item">
                          <span>Daily budget (UTC)</span>
                          <strong className="tabular">
                            ${(ai.dailySpendUsd + (ai.dailyReservedUsd || 0)).toFixed(2)} / ${ai.dailyUsdCap.toFixed(2)}
                          </strong>
                        </div>
                        <div className="cap-item">
                          <span>Hourly rate limit</span>
                          <strong className="tabular">
                            {ai.userAiShiftsLastHour}/{ai.perUserPerHour} you · {ai.globalAiShiftsLastHour}/{ai.globalPerHour} global
                          </strong>
                        </div>
                        <div className="cap-item">
                          <span>Max AI suites</span>
                          <strong className="tabular">{ai.maxAiFiles} per shift</strong>
                        </div>
                      </div>
                      {ai.blockedReason && (
                        <p className="cap-warn" role="status">{ai.blockedReason}</p>
                      )}
                      {overAiFileCap && (
                        <p className="cap-warn" role="status">
                          Public AI auto-fix is capped at {ai.maxAiFiles} suites per shift ({selectedFiles.length} selected). Uncheck extra suites or switch to Detection Only.
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="setup-box">
                  <p className="field-kicker">Schedule & overnight watch</p>
                  <div className="flex flex-wrap gap-4">
                    <label className="radio-row" style={{ marginTop: 4 }}>
                      <input type="radio" name="sched" checked={scheduleMode === "now"} onChange={() => setScheduleMode("now")} />
                      <span>Start now</span>
                    </label>
                    <label className="radio-row" style={{ marginTop: 4 }}>
                      <input type="radio" name="sched" checked={scheduleMode === "later"} onChange={() => setScheduleMode("later")} />
                      <span>Schedule tonight</span>
                    </label>
                  </div>
                  {scheduleMode === "later" && (
                    <input
                      type="datetime-local"
                      className="dark-input"
                      style={{ marginTop: 10, width: "100%" }}
                      value={scheduledAt}
                      onChange={e => setScheduledAt(e.target.value)}
                    />
                  )}
                  <label className="compact-inline-field">
                    <span>Overnight watch</span>
                    <select className="dark-select" value={watchHours} onChange={e => setWatchHours(Number(e.target.value))}>
                      <option value={0}>Single full shift</option>
                      <option value={2}>Watch for 2 hours</option>
                      <option value={6}>Watch overnight (6 hours)</option>
                      <option value={8}>Watch until morning (8 hours)</option>
                    </select>
                  </label>
                </div>
              </div>

              <footer className="doc-footer">
                <p className="muted-note">
                  Defaults: {state?.defaults?.hunt ?? 20}× hunt · {state?.defaults?.proof ?? 50}× proof · <code>--network=none</code> Docker sandbox
                  {ai?.enforced ? ` · Hard cap $${ai.perShiftUsdCap.toFixed(2)}/shift` : ""}
                </p>
                <button
                  type="button"
                  className="glass-btn is-solid"
                  disabled={Boolean(busy) || Boolean(activeShift) || !currentProject || currentProject.runner === "unsupported" || !selectedFiles.length || overAiFileCap}
                  onClick={() => launchShift(false)}
                >
                  {busy || (scheduleMode === "later" ? "Schedule Night Shift" : "Start Night Shift")}
                  <Icon name="right" size={15} />
                </button>
              </footer>
            </div>
          ) : (
            <div className="setup-box">
              <p className="field-kicker">Built-in sandbox target</p>
              <h2 style={{ margin: "4px 0 0", fontSize: 24, fontWeight: 500, letterSpacing: "-0.025em" }}>
                FlakeClinic Sample API (6 suites)
              </h2>
              <p className="modal-copy">
                Executes the real Chaos Scout stress harness, real isolated git worktree branches, AST/assertion guards,
                local SonarJS pre-gate, and {state?.defaults?.proof ?? 50}× determinism verification across 6 realistic test suites
                — including 1 deterministic product bug honestly quarantined at $0 AI spend.
              </p>
              <p className="muted-note" style={{ marginTop: 10 }}>
                Sample repairs use bundled deterministic recipes so the full live 3D agent choreography and Morning Report
                approve/discard workflow run cleanly without external LLM tokens.
              </p>

              <div style={{ marginTop: 16 }}>
                <p className="field-kicker">Schedule</p>
                <div className="flex flex-wrap gap-4">
                  <label className="radio-row" style={{ marginTop: 4 }}>
                    <input type="radio" name="demoSched" checked={scheduleMode === "now"} onChange={() => setScheduleMode("now")} />
                    <span>Run now (~20s)</span>
                  </label>
                  <label className="radio-row" style={{ marginTop: 4 }}>
                    <input type="radio" name="demoSched" checked={scheduleMode === "later"} onChange={() => setScheduleMode("later")} />
                    <span>Schedule tonight</span>
                  </label>
                </div>
                {scheduleMode === "later" && (
                  <input
                    type="datetime-local"
                    className="dark-input"
                    style={{ marginTop: 10, maxWidth: 320 }}
                    value={scheduledAt}
                    onChange={e => setScheduledAt(e.target.value)}
                  />
                )}
              </div>

              <footer className="doc-footer">
                <span className="muted-note">Watch all 5 glass agents collaborate in real time, then review diffs in Morning Report.</span>
                <button
                  type="button"
                  className="glass-btn is-solid"
                  disabled={Boolean(busy) || Boolean(activeShift)}
                  onClick={() => launchShift(true)}
                >
                  {busy || (scheduleMode === "later" ? "Schedule Sample Shift" : "Launch Sample Shift")}
                  <Icon name="right" size={15} />
                </button>
              </footer>
            </div>
          )}
        </section>
      )}

      {error && (
        <div className="alert-error flex flex-wrap items-center justify-between gap-3" role="alert">
          <span>{error}</span>
          {activeShift && /already have a shift/i.test(error) && (
            <button
              type="button"
              className="glass-btn is-danger"
              disabled={Boolean(busy)}
              onClick={cancelActive}
            >
              {busy === "Ending shift…" ? "Ending shift…" : "End active shift"}
            </button>
          )}
        </div>
      )}
    </motion.main>
  );
}
