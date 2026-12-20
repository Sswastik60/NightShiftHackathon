import { createReadStream, existsSync, statSync } from "node:fs";
import { extname, join } from "node:path";
import { REPO_ROOT } from "../config/env.mjs";
import { ClinicError, inside, requireThat, safeError, scrub } from "./common.mjs";
import { repositoryName } from "./github.mjs";
import { summary } from "./clinic.mjs";

const mime = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".webp": "image/webp",
  ".svg": "image/svg+xml", ".woff2": "font/woff2", ".txt": "text/plain", ".woff": "font/woff",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".json": "application/json",
  ".xml": "application/xml"
};

function serveFile(res, rootDir, file) {
  const type = mime[extname(file)];
  requireThat(type && /^(?:(?:assets|fonts)\/)?[\w.-]+$/.test(file), "Page not found.", 404);
  const target = inside(rootDir, file);
  requireThat(existsSync(target) && statSync(target).isFile(), "The site has not been built. Run npm run build.", 404);
  res.setHeader("Content-Type", type);
  const immutable = file.startsWith("assets/") || file.startsWith("fonts/");
  res.setHeader("Cache-Control", immutable ? "public, max-age=31536000, immutable" : "no-cache");
  createReadStream(target).on("error", () => res.destroy()).pipe(res);
}

function staticFile(path, res) {
  const clinicDist = join(REPO_ROOT, "web/dist");
  const showcaseDist = join(REPO_ROOT, "showcase/dist");
  const hasShowcase = existsSync(join(showcaseDist, "index.html"));

  // Live FlakeClinic app mounted cleanly at /app/
  if (path.startsWith("/app/")) {
    const file = path.slice("/app/".length) || "index.html";
    return serveFile(res, clinicDist, file);
  }

  // Dusk Wave landing page & 8-module showcase at /
  if (hasShowcase) {
    if (path === "/" || path === "/works" || /^\/works\/[a-z0-9-]+$/.test(path)) {
      return serveFile(res, showcaseDist, "index.html");
    }
    return serveFile(res, showcaseDist, path.slice(1));
  }

  // Graceful fallback to clinic app if showcase/dist is not built
  const file = path === "/" ? "index.html" : path.slice(1);
  return serveFile(res, clinicDist, file);
}

async function jsonBody(req) {
  requireThat(req.headers["content-type"]?.split(";")[0] === "application/json", "Send JSON data.", 415);
  const chunks = [];
  let size = 0;
  for await (const part of req) {
    size += part.length;
    requireThat(size <= 80_000, "Request too large.", 413);
    chunks.push(part);
  }
  try {
    const result = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (result && typeof result === "object" && !Array.isArray(result)) return result;
  } catch { /* Consistent 400 for invalid input */ }
  throw new ClinicError("Invalid JSON.");
}

function events(req, res, store, clinic, session, id, after) {
  const job = store.job(id, session.owner);
  res.writeHead(200, {
    "Content-Type": "text/event-stream", Connection: "keep-alive",
    "X-Accel-Buffering": "no", "Cache-Control": "no-cache, no-transform"
  });
  const send = payload => {
    if (payload.event) res.write("id: " + payload.event.seq + "\n");
    res.write("data: " + JSON.stringify(payload) + "\n\n");
  };
  const cursor = Number(req.headers["last-event-id"] || after || 0);
  send({ job: summary(job), backlog: store.events(id, Number.isSafeInteger(cursor) ? cursor : 0) });
  const pulse = setInterval(() => {
    if (!store.db.prepare("SELECT 1 FROM sessions WHERE digest=? AND expires>?").get(session.digest, Date.now())) return res.end();
    res.write(": pulse\n\n");
  }, 15_000);
  pulse.unref();
  clinic.on(id, send);
  res.on("close", () => {
    clearInterval(pulse);
    clinic.off(id, send);
  });
}

export function createHandler({ origin, local, publicMode = false, auth, github, clinic, store, config, vite }) {
  const base = new URL(origin);
  const secure = base.protocol === "https:";
  const cookie = secure ? "__Host-clinic" : "clinic";
  const setCookie = (res, token) => res.setHeader("Set-Cookie",
    cookie + "=" + token + "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" + (token ? 2592000 : 0) + (secure ? "; Secure" : ""));
  return async function handle(req, res) {
    const json = (data, status = 200) => {
      res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify(data));
    };
    const redirect = url => { res.writeHead(303, { Location: url }); res.end(); };
    const url = new URL(req.url, origin);
    const path = url.pathname;
    const isAuth = path.startsWith("/auth/");
    const query = url.searchParams;
    try {
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Referrer-Policy", "no-referrer");
      res.setHeader("X-Frame-Options", "DENY");
      res.setHeader("Permissions-Policy", "geolocation=(self), microphone=(), camera=()");
      if (!vite) res.setHeader("Content-Security-Policy",
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; " +
        "connect-src 'self' https://api.open-meteo.com; form-action 'self' https://github.com; object-src 'none'; frame-ancestors 'none'; base-uri 'self'");
      if (local && req.method === "GET" && req.headers.host === "localhost:" + base.port && base.hostname === "127.0.0.1") {
        return redirect(origin + path + url.search);
      }
      requireThat(req.headers.host === base.host && url.origin === origin, "Unknown clinic host.", 403);
      if (!path.startsWith("/api/") && !isAuth) {
        requireThat(["GET", "HEAD"].includes(req.method), "Method not allowed.", 405);
        if (path === "/app") return redirect("/app/" + url.search);
        if (vite && path.startsWith("/app/")) {
          req.url = req.url.slice("/app".length) || "/";
          return vite.middlewares(req, res);
        }
        if (vite && existsSync(join(REPO_ROOT, "showcase/dist/index.html"))) {
          return staticFile(path, res);
        }
        if (vite) return vite.middlewares(req, res);
        return staticFile(path, res);
      }
      res.setHeader("Cache-Control", "no-store");
      const token = (req.headers.cookie || "").split(/;\s*/).find(value => value.startsWith(cookie + "="))?.slice(cookie.length + 1);
      let session = store.session(token);
      if (req.method === "GET" && path === "/api/state" && !session) {
        const created = store.createSession();
        session = created.session;
        setCookie(res, created.token);
      }
      requireThat(session, "Reload to start a new session.", 401);
      if (isAuth && req.method === "GET") {
        const result = await auth.callback(session, path, query);
        if (result.token) setCookie(res, result.token);
        return redirect(result.url);
      }
      const post = req.method === "POST";
      requireThat(post || req.method === "GET", "Method not allowed.", 405);
      if (!post && path === "/api/state") {
        return json({
          user: session.user, csrf: session.csrf, connected: !!(session.user && store.secret(session.owner)),
          appConfigured: Boolean(auth.credentials()), local, publicMode,
          shifts: store.jobs(session.owner).map(summary),
          defaults: { hunt: config.huntRuns, proof: config.proofRuns, budget: config.maxShiftUsd },
          ai: typeof clinic.quota === "function" ? clinic.quota(session.owner) : null
        });
      }
      if (post) requireThat(req.headers.origin === origin && req.headers["x-clinic-csrf"] === session.csrf,
        "Refresh this tab before continuing.", 403);
      const body = post ? await jsonBody(req) : null;
      if (post && path === "/api/github/start") return json(auth.start(session, body.install === true));
      if (post && path === "/api/logout") {
        store.destroySession(session);
        setCookie(res, "");
        return json({ ok: true });
      }
      requireThat(local || publicMode || session.user, "Sign in to use this clinic.", 401);
      const access = async () => session.user ? auth.tokenFor(session.owner) : null;
      if (!post && path === "/api/github/repos") {
        requireThat(session.user, "Sign in to GitHub first.", 401);
        return json({ repositories: await github.repositories(await access()) });
      }
      if (!post && path === "/api/github/branches") {
        const name = repositoryName(query.get("repo"));
        const meta = await github.branches(await access(), name);
        session.repository = meta;
        store.saveSession(session);
        return json(meta);
      }
      if (post && path === "/api/github/inspect") {
        const meta = session.repository;
        requireThat(meta && meta.name === body.repo && meta.branches.some(b => b.name === body.branch),
          "Select a branch from the connected repository.");
        const scanned = await github.inspect(await access(), meta.name, body.branch);
        session.inspection = {
          ...scanned, repo: meta.name, branch: body.branch, authenticated: Boolean(session.user),
          canWrite: Boolean(session.user && meta.canWrite), expires: Date.now() + 30 * 60_000
        };
        store.saveSession(session);
        return json(session.inspection);
      }
      if (post && path === "/api/shifts") return json(clinic.create(session, body), 201);
      const match = path.match(/^\/api\/shifts\/([0-9a-f-]{36})(?:\/(events|cancel|review))?$/);
      if (match) {
        const [, id, action] = match;
        if (!post && !action) return json(clinic.details(session, id));
        if (!post && action === "events") return events(req, res, store, clinic, session, id, query.get("after"));
        if (post && action === "cancel") {
          clinic.cancel(session, id);
          return json({ ok: true });
        }
        if (post && action === "review") return json(await clinic.decide(session, id, body));
      }
      throw new ClinicError("Page not found.", 404);
    } catch (err) {
      if (res.headersSent) return res.destroy();
      if (!(err instanceof ClinicError)) console.error("Request error", scrub(err.message));
      if (isAuth) return redirect("/app/?error=" + encodeURIComponent(safeError(err)) + "#connect");
      json({ error: safeError(err) }, err instanceof ClinicError ? err.status : 500);
    }
  };
}
