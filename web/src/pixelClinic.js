// Crisp Pixel-Agents-inspired clinic simulation and renderer (576 x 320 virtual grid).
export const TILE = 16;
export const COLS = 36;
export const ROWS = 20;
export const VIRTUAL_WIDTH = COLS * TILE;
export const VIRTUAL_HEIGHT = ROWS * TILE;

export const AGENT_DEFS = [
  {
    id: "scout",
    name: "Chaos Scout",
    station: "Stress Bench",
    accent: "#d94e34",
    coat: "#e65a42",
    trim: "#1e3748",
    hair: "#5a3525",
    skin: "#f0c29e",
    accessory: "cap",
    desk: { x: 4, y: 11, w: 3, h: 2 },
    seat: { x: 5, y: 13 },
    counterSpot: { x: 15, y: 9 },
    idleSpot: { x: 2, y: 9 },
    roleNote: "Hunts intermittent failures with randomized N=20 stress iterations inside an isolated sandbox."
  },
  {
    id: "diagnostician",
    name: "Diagnostician",
    station: "Microscope Bay",
    accent: "#c97a16",
    coat: "#f2c15a",
    trim: "#4c3818",
    hair: "#2d2522",
    skin: "#e3aa80",
    accessory: "glasses",
    desk: { x: 5, y: 4, w: 3, h: 2 },
    seat: { x: 6, y: 6 },
    counterSpot: { x: 17, y: 8 },
    idleSpot: { x: 11, y: 5 },
    roleNote: "Runs headless Tirion diagnosis with strict JSON schema to isolate races vs deterministic bugs."
  },
  {
    id: "surgeon",
    name: "Surgeon",
    station: "Worktree Bay",
    accent: "#168065",
    coat: "#2bb58e",
    trim: "#13473a",
    hair: "#1d2430",
    skin: "#f3cdb0",
    accessory: "headlamp",
    desk: { x: 25, y: 4, w: 3, h: 2 },
    seat: { x: 26, y: 6 },
    counterSpot: { x: 18, y: 8 },
    idleSpot: { x: 29, y: 6 },
    roleNote: "Applies minimal root-cause patches inside isolated git worktree branches without touching main."
  },
  {
    id: "verifier",
    name: "Dual Verifier",
    station: "50x Proof Rig",
    accent: "#23649e",
    coat: "#3885c7",
    trim: "#143554",
    hair: "#8c4a27",
    skin: "#d6946b",
    accessory: "visor",
    desk: { x: 27, y: 11, w: 3, h: 2 },
    seat: { x: 28, y: 13 },
    counterSpot: { x: 20, y: 9 },
    idleSpot: { x: 31, y: 15 },
    roleNote: "Enforces AST assertion guard, SonarQube static rules, and 50/50 determinism proof."
  },
  {
    id: "officer",
    name: "Morning Officer",
    station: "Morning Press",
    accent: "#1f3542",
    coat: "#294657",
    trim: "#d4a64a",
    hair: "#444c54",
    skin: "#ecc09d",
    accessory: "badge",
    desk: { x: 16, y: 15, w: 4, h: 2 },
    seat: { x: 17, y: 17 },
    counterSpot: { x: 17, y: 11 },
    idleSpot: { x: 12, y: 17 },
    roleNote: "Compiles the candid Morning Report and prepares one-click PR, merge, or revert controls."
  }
];

const BLOCKED_RECTS = [
  { x: 0, y: 0, w: COLS, h: 3 }, // north wall
  { x: 0, y: 0, w: 1, h: ROWS }, // west wall
  { x: COLS - 1, y: 0, w: 1, h: ROWS }, // east wall
  { x: 0, y: ROWS - 1, w: COLS, h: 1 }, // south wall
  { x: 16, y: 9, w: 4, h: 2 }, // central handoff counter
  { x: 32, y: 4, w: 3, h: 2 }, // coffee counter
  { x: 32, y: 9, w: 3, h: 3 }, // docker worker rack
  { x: 1, y: 4, w: 1, h: 1 }, // plant
  { x: 1, y: 17, w: 1, h: 1 }, // plant
  { x: 34, y: 17, w: 1, h: 1 }, // plant
  ...AGENT_DEFS.map(a => a.desk)
];

function buildWalkableGrid() {
  const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(true));
  for (const r of BLOCKED_RECTS) {
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) {
        if (y >= 0 && y < ROWS && x >= 0 && x < COLS) grid[y][x] = false;
      }
    }
  }
  return grid;
}

const WALKABLE = buildWalkableGrid();

function findPath(sx, sy, tx, ty) {
  const startX = Math.max(1, Math.min(COLS - 2, Math.round(sx)));
  const startY = Math.max(3, Math.min(ROWS - 2, Math.round(sy)));
  const goalX = Math.max(1, Math.min(COLS - 2, Math.round(tx)));
  const goalY = Math.max(3, Math.min(ROWS - 2, Math.round(ty)));
  if (startX === goalX && startY === goalY) return [];

  const key = (x, y) => y * COLS + x;
  const prev = new Int16Array(COLS * ROWS).fill(-1);
  const visited = new Uint8Array(COLS * ROWS);
  const queue = [startX, startY];
  visited[key(startX, startY)] = 1;
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  let found = false;
  for (let head = 0; head < queue.length; head += 2) {
    const cx = queue[head];
    const cy = queue[head + 1];
    if (cx === goalX && cy === goalY) {
      found = true;
      break;
    }
    for (const [dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      const idx = key(nx, ny);
      if (visited[idx] || !WALKABLE[ny][nx]) continue;
      visited[idx] = 1;
      prev[idx] = key(cx, cy);
      queue.push(nx, ny);
    }
  }
  if (!found) return [{ x: goalX, y: goalY }];
  const path = [];
  let cur = key(goalX, goalY);
  const startKey = key(startX, startY);
  while (cur !== startKey && cur >= 0) {
    path.push({ x: cur % COLS, y: Math.floor(cur / COLS) });
    cur = prev[cur];
  }
  return path.reverse();
}

export function suiteLabel(testFile = "") {
  return String(testFile).split(/[\\/]/).pop().replace(/\.(test|spec)\.[cm]?[jt]sx?$/i, "").replace(/\.py$/i, "");
}

export function agentForStage(stage) {
  if (["prepare", "download", "install", "hunt", "scout", "watch", "recheck"].includes(stage)) return "scout";
  if (stage === "diagnose") return "diagnostician";
  if (stage === "cure") return "surgeon";
  if (["verify", "proof"].includes(stage)) return "verifier";
  return "officer";
}

export function formatEventLine(ev) {
  const name = ev.testFile ? suiteLabel(ev.testFile) : "";
  switch (ev.stage) {
    case "scheduled": return "Shift scheduled — awaiting start window";
    case "queued": return "Shift queued — assigning worker";
    case "prepare": return ev.resume ? "Resuming from saved Omega checkpoint" : "Preparing isolated workspace";
    case "download": return `Snapshot unpacked (${ev.files ?? 0} files)`;
    case "install": return `Installing ${ev.runner || "project"} dependencies inside Docker`;
    case "hunt": return `Stress ${name} ${ev.iteration}/${ev.total} — ${ev.ok ? "pass" : "FAIL"} (${ev.passed}/${ev.iteration})`;
    case "scout": return `Scout complete: ${ev.flaky} flaky, ${ev.broken} broken, ${ev.clean} clean`;
    case "diagnose": return `Diagnosing ${name} (${ev.passed}/${ev.total} passed)`;
    case "cure": return `Patching ${name} in isolated git worktree`;
    case "verify": return `AST guard + SonarJS check on ${name}`;
    case "proof": return `Proof ${name} ${ev.iteration}/${ev.total} — ${ev.ok ? "pass" : "FAIL"}`;
    case "result": return `${name} -> ${ev.status}`;
    case "watch": return "Entering overnight regression watch sweep";
    case "recheck": return `Recheck ${name} ${ev.iteration}/${ev.total} — ${ev.ok ? "pass" : "FAIL"}`;
    case "report": return `Compiling Morning Report (${ev.suites} suites)`;
    case "completed": return "Morning Report delivered";
    case "decision": return `Human ${ev.action}: ${name} -> ${ev.status}`;
    case "cancelled": return "Shift cancelled";
    case "failed": return "Shift stopped with error";
    default: return ev.stage;
  }
}

/**
 * Derive live workstation statuses and handoff triggers directly from real server events.
 */
export function deriveClinicSnapshot(events = [], job = null) {
  const status = job?.status || "idle";
  const logs = Object.fromEntries(AGENT_DEFS.map(a => [a.id, []]));
  const suites = new Map();
  let activeAgent = null;
  let lastStage = null;
  let dockerActive = false;
  let sonarStatus = "pending";
  let handoff = null;
  let proofCounter = null;

  for (const ev of events) {
    const owner = agentForStage(ev.stage);
    logs[owner].push(ev);
    lastStage = ev.stage;
    if (ev.testFile) {
      const prev = suites.get(ev.testFile) || { testFile: ev.testFile, name: suiteLabel(ev.testFile), stage: "queued" };
      const next = { ...prev, stage: ev.stage };
      if (ev.stage === "hunt") {
        next.initial = [ev.passed, ev.total];
        next.huntIter = ev.iteration;
      } else if (ev.stage === "proof") {
        next.proof = [ev.passed, ev.total];
        proofCounter = { name: next.name, passed: ev.passed, total: ev.total };
      } else if (ev.stage === "result") {
        next.outcome = ev.status;
      }
      suites.set(ev.testFile, next);
    }

    if (["prepare", "download", "install", "hunt", "recheck"].includes(ev.stage)) {
      activeAgent = "scout";
      dockerActive = ev.stage === "install" || ev.stage === "hunt" || ev.stage === "recheck";
    } else if (ev.stage === "diagnose") {
      if (activeAgent && activeAgent !== "diagnostician") {
        handoff = { from: "scout", to: "diagnostician", color: "#f39c38", seq: ev.seq };
      }
      activeAgent = "diagnostician";
      dockerActive = false;
    } else if (ev.stage === "cure") {
      handoff = { from: "diagnostician", to: "surgeon", color: "#2bb58e", seq: ev.seq };
      activeAgent = "surgeon";
    } else if (["verify", "proof"].includes(ev.stage)) {
      if (activeAgent !== "verifier") {
        handoff = { from: "surgeon", to: "verifier", color: "#3885c7", seq: ev.seq };
      }
      activeAgent = "verifier";
      dockerActive = ev.stage === "proof";
    } else if (ev.stage === "result") {
      const tone = ev.status === "READY_FOR_APPROVAL" ? "#2da468"
        : ev.status === "QUARANTINED" ? "#e07b28" : "#4b8fc2";
      handoff = { from: activeAgent || "verifier", to: "officer", color: tone, seq: ev.seq };
      if (ev.status === "READY_FOR_APPROVAL") sonarStatus = "ok";
    } else if (["report", "completed", "decision"].includes(ev.stage)) {
      activeAgent = "officer";
      dockerActive = false;
    }
  }

  const latestByAgent = Object.fromEntries(
    AGENT_DEFS.map(a => [a.id, logs[a.id][logs[a.id].length - 1] || null])
  );

  if (["completed", "cancelled", "failed"].includes(status)) {
    dockerActive = false;
    activeAgent = status === "completed" ? "officer" : null;
  }

  const bubbles = {};
  for (const def of AGENT_DEFS) {
    const ev = latestByAgent[def.id];
    const working = activeAgent === def.id && (status === "running" || status === "queued");
    if (!ev) {
      bubbles[def.id] = status === "scheduled"
        ? { text: "Standing by", tone: "slate" }
        : { text: "Coffee break", tone: "slate" };
      continue;
    }
    const name = ev.testFile ? suiteLabel(ev.testFile) : "";
    if (def.id === "scout") {
      if (ev.stage === "install") bubbles.scout = { text: `Docker ${ev.runner}`, tone: "amber" };
      else if (ev.stage === "hunt") bubbles.scout = { text: `${name} ${ev.iteration}/${ev.total}`, tone: ev.ok ? "blue" : "amber" };
      else if (ev.stage === "recheck") bubbles.scout = { text: `Recheck ${ev.iteration}/${ev.total}`, tone: "blue" };
      else if (ev.stage === "watch") bubbles.scout = { text: "Night watch", tone: "blue" };
      else if (ev.stage === "scout") bubbles.scout = { text: `${ev.flaky} flaky found`, tone: "amber" };
      else bubbles.scout = { text: working ? "Preparing repo" : "Scout ready", tone: "blue" };
    } else if (def.id === "diagnostician") {
      bubbles.diagnostician = ev.passed === 0
        ? { text: `0/${ev.total} app bug`, tone: "amber" }
        : { text: `Trace ${name}`, tone: "amber" };
    } else if (def.id === "surgeon") {
      bubbles.surgeon = { text: `Patch ${name}`, tone: "teal" };
    } else if (def.id === "verifier") {
      bubbles.verifier = ev.stage === "proof"
        ? { text: `Proof ${ev.passed}/${ev.total}`, tone: ev.ok ? "green" : "amber" }
        : { text: `AST + SonarJS`, tone: "blue" };
    } else if (def.id === "officer") {
      bubbles.officer = status === "completed"
        ? { text: "Report ready!", tone: "green" }
        : ev.stage === "report"
        ? { text: "Pressing report", tone: "green" }
        : { text: `Logged ${name || "shift"}`, tone: "slate" };
    }
  }

  return {
    status,
    activeAgent,
    lastStage,
    dockerActive,
    sonarStatus,
    handoff,
    proofCounter,
    bubbles,
    logs,
    suites: [...suites.values()]
  };
}

function drawRect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawPixelSprite(ctx, def, state, dir, frame, x, y, selected, carrying) {
  const bob = state === "walk" ? (frame % 2 === 0 ? 0 : -1) : state === "work" ? (frame % 2 === 0 ? 0 : 1) : 0;
  const px = Math.round(x - 8);
  const py = Math.round(y - 20 + bob);

  // Soft floor shadow
  drawRect(ctx, px + 3, Math.round(y + 1), 10, 3, "rgba(18, 34, 43, 0.25)");

  if (selected) {
    ctx.strokeStyle = "#fff9b8";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(px - 2, py - 2, 20, 25);
  }

  // Legs (animated walk stride)
  const stride = state === "walk" ? (frame % 2 === 0 ? -1 : 1) : 0;
  drawRect(ctx, px + 5 + stride, py + 16, 2, 4, "#24313b");
  drawRect(ctx, px + 9 - stride, py + 16, 2, 4, "#24313b");
  drawRect(ctx, px + 4 + stride, py + 19, 3, 2, "#13191f");
  drawRect(ctx, px + 9 - stride, py + 19, 3, 2, "#13191f");

  // Torso / Coat
  drawRect(ctx, px + 4, py + 9, 8, 8, def.coat);
  drawRect(ctx, px + 6, py + 10, 4, 5, "#fffaf0"); // inner shirt / coat lapel
  drawRect(ctx, px + 4, py + 9, 8, 1, def.trim);

  // Arms (typing bounce or holding handoff packet)
  const armOffset = state === "work" ? (frame % 2 === 0 ? -1 : 1) : 0;
  drawRect(ctx, px + 2, py + 10 + armOffset, 2, 5, def.coat);
  drawRect(ctx, px + 12, py + 10 - armOffset, 2, 5, def.coat);
  drawRect(ctx, px + 2, py + 15 + armOffset, 2, 2, def.skin);
  drawRect(ctx, px + 12, py + 15 - armOffset, 2, 2, def.skin);

  // Head + Hair
  drawRect(ctx, px + 4, py + 2, 8, 7, def.skin);
  drawRect(ctx, px + 4, py + 1, 8, 3, def.hair);
  if (dir !== "up") {
    const eyeShift = dir === "left" ? -1 : dir === "right" ? 1 : 0;
    drawRect(ctx, px + 5 + eyeShift, py + 5, 1, 2, "#17252a");
    drawRect(ctx, px + 10 + eyeShift, py + 5, 1, 2, "#17252a");
  }

  // Distinct Role Accessories
  if (def.accessory === "cap") {
    drawRect(ctx, px + 3, py, 10, 3, def.trim);
    drawRect(ctx, px + 9, py + 2, 5, 1, def.trim);
  } else if (def.accessory === "glasses") {
    drawRect(ctx, px + 4, py + 5, 3, 2, "#243442");
    drawRect(ctx, px + 9, py + 5, 3, 2, "#243442");
    drawRect(ctx, px + 7, py + 5, 2, 1, "#243442");
  } else if (def.accessory === "headlamp") {
    drawRect(ctx, px + 4, py + 2, 8, 1, "#234a40");
    drawRect(ctx, px + 6, py + 1, 4, 2, "#ffe985");
  } else if (def.accessory === "visor") {
    drawRect(ctx, px + 4, py + 4, 8, 2, "#7be2ff");
  } else if (def.accessory === "badge") {
    drawRect(ctx, px + 9, py + 12, 2, 2, def.trim);
  }

  // Carried handoff parcel
  if (carrying) {
    drawRect(ctx, px + 4, py + 12, 8, 6, carrying.color);
    drawRect(ctx, px + 5, py + 13, 6, 1, "#fffdf6");
  }
}

function drawSpeechBubble(ctx, text, tone, x, y) {
  if (!text) return;
  ctx.font = "bold 9px monospace";
  const padX = 5;
  const w = Math.min(126, ctx.measureText(text).width + padX * 2);
  const h = 15;
  const bx = Math.max(4, Math.min(VIRTUAL_WIDTH - w - 4, Math.round(x - w / 2)));
  const by = Math.max(4, Math.round(y - 38));

  const bgMap = {
    green: "#e7f7ec",
    amber: "#fff3df",
    blue: "#e8f3ff",
    teal: "#e3f7f2",
    slate: "#f5f4ee"
  };
  const borderMap = {
    green: "#257a4b",
    amber: "#b85d12",
    blue: "#226499",
    teal: "#167a62",
    slate: "#5e6a6f"
  };

  drawRect(ctx, bx, by, w, h, borderMap[tone] || borderMap.slate);
  drawRect(ctx, bx + 1, by + 1, w - 2, h - 2, bgMap[tone] || bgMap.slate);
  drawRect(ctx, Math.round(x - 1), by + h, 3, 2, borderMap[tone] || borderMap.slate);
  ctx.fillStyle = "#17252a";
  ctx.textBaseline = "middle";
  ctx.fillText(text, bx + padX, by + h / 2 + 0.5, w - padX * 2);
}

function buildStaticRoom(timeOfDay) {
  const off = document.createElement("canvas");
  off.width = VIRTUAL_WIDTH;
  off.height = VIRTUAL_HEIGHT;
  const ctx = off.getContext("2d");

  // Checkerboard clinic floor
  for (let y = 3; y < ROWS - 1; y++) {
    for (let x = 1; x < COLS - 1; x++) {
      const even = (x + y) % 2 === 0;
      const base = timeOfDay === "night"
        ? (even ? "#d9d2c0" : "#cfc7b4")
        : (even ? "#f5efde" : "#ece4d0");
      drawRect(ctx, x * TILE, y * TILE, TILE, TILE, base);
    }
  }

  // Soft rug under central handoff bay
  drawRect(ctx, 13 * TILE, 7 * TILE, 10 * TILE, 6 * TILE, "#d8e7de");
  drawRect(ctx, 13 * TILE + 2, 7 * TILE + 2, 10 * TILE - 4, 6 * TILE - 4, "#e6f0ea");

  // Walls
  drawRect(ctx, 0, 0, VIRTUAL_WIDTH, 3 * TILE, "#d9e8df");
  drawRect(ctx, 0, 2 * TILE + 4, VIRTUAL_WIDTH, 12, "#8eb49f");
  drawRect(ctx, 0, 3 * TILE - 2, VIRTUAL_WIDTH, 2, "#355346");
  drawRect(ctx, 0, 0, TILE, VIRTUAL_HEIGHT, "#5c7569");
  drawRect(ctx, VIRTUAL_WIDTH - TILE, 0, TILE, VIRTUAL_HEIGHT, "#5c7569");
  drawRect(ctx, 0, VIRTUAL_HEIGHT - TILE, VIRTUAL_WIDTH, TILE, "#4a6157");

  // 3 Windows looking onto outside sky
  const skyColor = timeOfDay === "night" ? "#0d235c" : timeOfDay === "dusk" ? "#eb9e7d" : "#7cc6ff";
  for (const wx of [4, 15, 27]) {
    drawRect(ctx, wx * TILE, 8, 4 * TILE, 26, "#466357");
    drawRect(ctx, wx * TILE + 2, 10, 4 * TILE - 4, 22, skyColor);
    drawRect(ctx, wx * TILE + 2 * TILE - 1, 10, 2, 22, "#f9f7ef");
    if (timeOfDay === "night") {
      drawRect(ctx, wx * TILE + 8, 14, 2, 2, "#fff9c4");
      drawRect(ctx, wx * TILE + 42, 18, 2, 2, "#fff9c4");
    }
  }

  // Wall header plaque
  drawRect(ctx, 11 * TILE, 6, 14 * TILE, 14, "#17322b");
  ctx.fillStyle = "#f9f5e3";
  ctx.font = "bold 8px monospace";
  ctx.textAlign = "center";
  ctx.fillText("FLAKECLINIC LAB · 5-AGENT BAY", 18 * TILE, 15);
  ctx.textAlign = "left";

  // Central Handoff Counter
  drawRect(ctx, 16 * TILE, 9 * TILE, 4 * TILE, 2 * TILE, "#5b4231");
  drawRect(ctx, 16 * TILE + 2, 9 * TILE + 2, 4 * TILE - 4, 2 * TILE - 6, "#d9c4a3");
  ctx.fillStyle = "#5b4231";
  ctx.font = "bold 7px monospace";
  ctx.fillText("HANDOFF", 16 * TILE + 12, 10 * TILE - 1);

  // 5 Agent Workstations
  for (const def of AGENT_DEFS) {
    const { x, y, w, h } = def.desk;
    drawRect(ctx, x * TILE, y * TILE, w * TILE, h * TILE, "#48382c");
    drawRect(ctx, x * TILE + 2, y * TILE + 2, w * TILE - 4, h * TILE - 6, "#e6d8be");
    // Monitor
    drawRect(ctx, x * TILE + 6, y * TILE + 4, 14, 10, "#1d2b36");
    drawRect(ctx, x * TILE + 8, y * TILE + 6, 10, 6, def.accent);
    // Station label plate
    drawRect(ctx, x * TILE + 2, (y + h) * TILE - 5, w * TILE - 4, 4, def.accent);
  }

  // Coffee bar
  drawRect(ctx, 32 * TILE, 4 * TILE, 3 * TILE, 2 * TILE, "#4e392a");
  drawRect(ctx, 32 * TILE + 4, 4 * TILE + 4, 14, 14, "#666e75");
  drawRect(ctx, 32 * TILE + 24, 4 * TILE + 8, 12, 10, "#fffdf6");

  // Docker Server Rack
  drawRect(ctx, 32 * TILE, 9 * TILE, 3 * TILE, 3 * TILE, "#232d36");
  drawRect(ctx, 32 * TILE + 4, 9 * TILE + 4, 3 * TILE - 8, 3 * TILE - 8, "#161d24");

  // Plants
  for (const [px, py] of [[1, 4], [1, 17], [34, 17]]) {
    drawRect(ctx, px * TILE + 4, py * TILE + 8, 8, 7, "#b66848");
    drawRect(ctx, px * TILE + 2, py * TILE + 2, 12, 7, "#3e8755");
    drawRect(ctx, px * TILE + 4, py * TILE, 8, 4, "#5fb076");
  }

  return off;
}

/**
 * Mount the interactive Pixel-Agents canvas simulation and return an updater + cleanup.
 */
export function mountPixelClinic(canvas, { onSelectAgent, reducedMotion }) {
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;

  let timeOfDay = "night";
  let roomLayer = buildStaticRoom(timeOfDay);
  let selectedId = null;
  let lastSnapshot = deriveClinicSnapshot([], null);
  let lastHandoffSeq = 0;

  const agents = AGENT_DEFS.map((def, index) => ({
    def,
    x: def.seat.x * TILE + 8,
    y: def.seat.y * TILE + 8,
    target: def.seat,
    path: [],
    dir: "down",
    state: "idle",
    carrying: null,
    idleTimer: 1.5 + index * 0.8
  }));

  function moveTo(agent, tx, ty, carrying = null) {
    const gx = Math.round((agent.x - 8) / TILE);
    const gy = Math.round((agent.y - 8) / TILE);
    agent.target = { x: tx, y: ty };
    agent.path = findPath(gx, gy, tx, ty);
    agent.carrying = carrying;
    if (agent.path.length) agent.state = "walk";
  }

  function applySnapshot(snapshot, nextTime) {
    if (nextTime && nextTime !== timeOfDay) {
      timeOfDay = nextTime;
      roomLayer = buildStaticRoom(timeOfDay);
    }
    lastSnapshot = snapshot;

    // Trigger visible handoff walk via central counter when stage advances
    if (snapshot.handoff && snapshot.handoff.seq !== lastHandoffSeq) {
      lastHandoffSeq = snapshot.handoff.seq;
      const fromAgent = agents.find(a => a.def.id === snapshot.handoff.from);
      const toAgent = agents.find(a => a.def.id === snapshot.handoff.to);
      if (fromAgent && !reducedMotion) {
        moveTo(fromAgent, fromAgent.def.counterSpot.x, fromAgent.def.counterSpot.y, {
          color: snapshot.handoff.color
        });
        fromAgent.returnHomeAfter = true;
      }
      if (toAgent && !reducedMotion) {
        moveTo(toAgent, toAgent.def.counterSpot.x, toAgent.def.counterSpot.y, null);
        toAgent.returnHomeAfter = true;
      }
    }

    for (const agent of agents) {
      const isWorking = snapshot.activeAgent === agent.def.id &&
        (snapshot.status === "running" || snapshot.status === "queued");
      if (isWorking && !agent.returnHomeAfter) {
        const seat = agent.def.seat;
        if (Math.hypot(agent.x - (seat.x * TILE + 8), agent.y - (seat.y * TILE + 8)) > 6) {
          moveTo(agent, seat.x, seat.y, null);
        } else {
          agent.state = "work";
          agent.dir = "up";
        }
      } else if (!isWorking && agent.state === "work") {
        agent.state = "idle";
        agent.dir = "down";
      }
    }
  }

  function setSelected(id) {
    selectedId = id;
  }

  function onClick(event) {
    const rect = canvas.getBoundingClientRect();
    const vx = ((event.clientX - rect.left) / rect.width) * VIRTUAL_WIDTH;
    const vy = ((event.clientY - rect.top) / rect.height) * VIRTUAL_HEIGHT;

    let hit = null;
    let best = 26;
    for (const agent of agents) {
      const d = Math.hypot(vx - agent.x, vy - (agent.y - 8));
      if (d < best) {
        best = d;
        hit = agent.def.id;
      }
    }
    if (!hit) {
      for (const def of AGENT_DEFS) {
        const { x, y, w, h } = def.desk;
        if (vx >= x * TILE && vx <= (x + w) * TILE && vy >= y * TILE && vy <= (y + h + 1) * TILE) {
          hit = def.id;
          break;
        }
      }
    }
    if (hit) {
      selectedId = hit;
      onSelectAgent?.(hit);
    }
  }

  canvas.addEventListener("click", onClick);

  let raf = 0;
  let lastTs = performance.now();
  let animTime = 0;

  function tick(now) {
    const dt = Math.min((now - lastTs) / 1000, 0.05);
    lastTs = now;
    animTime += dt;
    const frame = Math.floor(animTime * 4);

    // Move agents smoothly along grid paths
    for (const agent of agents) {
      if (agent.path.length) {
        const next = agent.path[0];
        const nx = next.x * TILE + 8;
        const ny = next.y * TILE + 8;
        const dx = nx - agent.x;
        const dy = ny - agent.y;
        const dist = Math.hypot(dx, dy);
        const speed = 58 * dt;
        if (Math.abs(dx) > Math.abs(dy)) agent.dir = dx >= 0 ? "right" : "left";
        else agent.dir = dy >= 0 ? "down" : "up";

        if (dist <= speed || reducedMotion) {
          agent.x = nx;
          agent.y = ny;
          agent.path.shift();
          if (!agent.path.length) {
            if (agent.returnHomeAfter) {
              agent.returnHomeAfter = false;
              moveTo(agent, agent.def.seat.x, agent.def.seat.y, null);
            } else {
              const working = lastSnapshot.activeAgent === agent.def.id &&
                (lastSnapshot.status === "running" || lastSnapshot.status === "queued");
              agent.state = working ? "work" : "idle";
              agent.dir = working ? "up" : "down";
              agent.carrying = null;
            }
          }
        } else {
          agent.x += (dx / dist) * speed;
          agent.y += (dy / dist) * speed;
        }
      } else if (!reducedMotion && lastSnapshot.status === "idle" && agent.state === "idle") {
        agent.idleTimer -= dt;
        if (agent.idleTimer <= 0) {
          agent.idleTimer = 3.5 + Math.random() * 4;
          const atSeat = Math.hypot(agent.x - (agent.def.seat.x * TILE + 8), agent.y - (agent.def.seat.y * TILE + 8)) < 6;
          const dest = atSeat ? agent.def.idleSpot : agent.def.seat;
          moveTo(agent, dest.x, dest.y, null);
        }
      }
    }

    // Draw room background
    ctx.drawImage(roomLayer, 0, 0);

    // Animated Docker rack LEDs
    for (let i = 0; i < 4; i++) {
      const lit = lastSnapshot.dockerActive && ((frame + i) % 3 !== 0);
      drawRect(ctx, 32 * TILE + 7 + i * 7, 9 * TILE + 9, 4, 4, lit ? "#50e392" : "#2d3b46");
      drawRect(ctx, 32 * TILE + 7 + i * 7, 9 * TILE + 18, 4, 4, lastSnapshot.dockerActive ? "#7be2ff" : "#2d3b46");
    }

    // Animated Coffee steam
    if (!reducedMotion && frame % 2 === 0) {
      drawRect(ctx, 33 * TILE + 10, 4 * TILE + 2, 2, 3, "rgba(255,255,255,0.65)");
      drawRect(ctx, 33 * TILE + 14, 4 * TILE + 1, 2, 2, "rgba(255,255,255,0.45)");
    }

    // SonarQube Tower light beside Verifier
    const sonarColor = lastSnapshot.sonarStatus === "ok" ? "#45d17d" : "#f0b441";
    drawRect(ctx, 30 * TILE + 2, 11 * TILE, 8, 16, "#24303a");
    drawRect(ctx, 30 * TILE + 4, 11 * TILE + 3, 4, 4, sonarColor);

    // Sort agents back-to-front by Y for clean pixel overlap
    const ordered = [...agents].sort((a, b) => a.y - b.y);
    for (const agent of ordered) {
      drawPixelSprite(
        ctx,
        agent.def,
        agent.state,
        agent.dir,
        frame,
        agent.x,
        agent.y,
        selectedId === agent.def.id,
        agent.carrying
      );
    }

    // Draw status bubbles above agents
    for (const agent of ordered) {
      const bubble = lastSnapshot.bubbles[agent.def.id];
      const highlight = lastSnapshot.activeAgent === agent.def.id || selectedId === agent.def.id;
      if (bubble && (highlight || lastSnapshot.status === "running" || lastSnapshot.status === "completed")) {
        drawSpeechBubble(ctx, bubble.text, bubble.tone, agent.x, agent.y);
      }
    }

    raf = requestAnimationFrame(tick);
  }

  raf = requestAnimationFrame(tick);
  return {
    update: applySnapshot,
    select: setSelected,
    destroy() {
      cancelAnimationFrame(raf);
      canvas.removeEventListener("click", onClick);
    }
  };
}

export const DEMO_REPLAY_TIMELINE = [
  { delayMs: 250, stage: "prepare", resume: false },
  { delayMs: 650, stage: "hunt", testFile: "test/cache-store.test.mjs", iteration: 4, passed: 1, total: 10, ok: false },
  { delayMs: 1100, stage: "hunt", testFile: "test/cache-store.test.mjs", iteration: 10, passed: 1, total: 10, ok: false },
  { delayMs: 1500, stage: "hunt", testFile: "test/invoice-tax.test.mjs", iteration: 10, passed: 0, total: 10, ok: false },
  { delayMs: 1900, stage: "hunt", testFile: "test/token-bucket.test.mjs", iteration: 10, passed: 10, total: 10, ok: true },
  { delayMs: 2200, stage: "result", testFile: "test/token-bucket.test.mjs", status: "CLEAN" },
  { delayMs: 2450, stage: "scout", total: 3, flaky: 1, broken: 1, clean: 1 },
  { delayMs: 2800, stage: "diagnose", testFile: "test/invoice-tax.test.mjs", passed: 0, total: 10 },
  { delayMs: 3400, stage: "result", testFile: "test/invoice-tax.test.mjs", status: "QUARANTINED" },
  { delayMs: 3800, stage: "diagnose", testFile: "test/cache-store.test.mjs", passed: 1, total: 10 },
  { delayMs: 4600, stage: "cure", testFile: "test/cache-store.test.mjs", summary: "Split shared FileCache path" },
  { delayMs: 5600, stage: "verify", testFile: "test/cache-store.test.mjs", total: 20 },
  { delayMs: 6200, stage: "proof", testFile: "test/cache-store.test.mjs", iteration: 10, passed: 10, total: 20, ok: true },
  { delayMs: 6900, stage: "proof", testFile: "test/cache-store.test.mjs", iteration: 20, passed: 20, total: 20, ok: true },
  { delayMs: 7400, stage: "result", testFile: "test/cache-store.test.mjs", status: "READY_FOR_APPROVAL" },
  { delayMs: 8000, stage: "report", suites: 3 },
  { delayMs: 8600, stage: "completed" }
];
