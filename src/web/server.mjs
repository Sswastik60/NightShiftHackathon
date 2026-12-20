import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { loadConfig, REPO_ROOT } from "../config/env.mjs";
import { bootstrapTirionAuth } from "../integrations/tirion-adapter.mjs";
import { authentication } from "./auth.mjs";
import { Clinic } from "./clinic.mjs";
import { createGitHub } from "./github.mjs";
import { createHandler } from "./http.mjs";
import { ClinicStore } from "./store.mjs";
import { requireThat } from "./common.mjs";

function reserve(dir) {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const lock = join(dir, "server.pid");
  if (existsSync(lock)) {
    const pid = Number(readFileSync(lock, "utf8"));
    try { process.kill(pid, 0); throw new Error("A clinic is already running for this data directory."); }
    catch (err) { if (err.code !== "ESRCH") throw err; }
    unlinkSync(lock);
  }
  writeFileSync(lock, String(process.pid), { flag: "wx" });
  return () => { if (existsSync(lock) && Number(readFileSync(lock, "utf8")) === process.pid) unlinkSync(lock); };
}

function appConfig() {
  const { GITHUB_APP_CLIENT_ID: clientId, GITHUB_APP_CLIENT_SECRET: clientSecret, GITHUB_APP_SLUG: slug } = process.env;
  return clientId && clientSecret && slug ? { clientId, clientSecret, slug } : null;
}

export async function startServer(options = {}) {
  const config = { ...loadConfig(), ...options.config };
  const port = Number(options.port ?? process.env.PORT ?? 5173);
  const dir = resolve(options.dir || process.env.CLINIC_DATA_DIR || join(REPO_ROOT, ".flakeclinic", "web"));
  const host = options.host || process.env.CLINIC_HOST || "127.0.0.1";
  const publicUrl = options.origin ?? process.env.CLINIC_ORIGIN;
  const allowedUsers = (process.env.CLINIC_GITHUB_USERS || "").toLowerCase().split(",").map(s => s.trim()).filter(Boolean);
  const publicMode = options.publicMode ?? process.env.CLINIC_PUBLIC_MODE === "1";
  const app = options.app ?? appConfig();
  const local = host === "127.0.0.1" && !publicUrl;
  requireThat(local || (publicUrl?.startsWith("https://") && !options.dev && (publicMode || (app && allowedUsers.length))),
    "A hosted clinic needs CLINIC_ORIGIN (HTTPS), a production build, and either CLINIC_PUBLIC_MODE=1 or GitHub App credentials + CLINIC_GITHUB_USERS.");
  const release = reserve(dir);
  const server = createServer();
  let store, clinic, vite;
  try {
    await new Promise((done, fail) => server.once("error", fail).listen(port, host, done));
    const origin = publicUrl ? new URL(publicUrl).origin : "http://" + host + ":" + server.address().port;
    store = new ClinicStore(dir);
    const github = options.github || createGitHub();
    const auth = authentication({ store, github, origin, app, local, publicMode, allowedUsers });
    const aiStatus = options.aiStatus ?? bootstrapTirionAuth(config, { local });
    clinic = new Clinic({ root: join(dir, "shifts"), store, config, github, tokenFor: auth.tokenFor, worker: options.worker, aiStatus, publicMode });
    if (options.dev) {
      const web = join(REPO_ROOT, "web");
      const { createServer: createVite } = await import("vite");
      vite = await createVite({ root: web, server: {
        middlewareMode: true, hmr: { server }, fs: { strict: true, allow: [web, join(REPO_ROOT, "node_modules")] }
      } });
    }
    server.on("request", createHandler({ origin, local, publicMode, auth, github, clinic, store, config, vite }));
    clinic.start();
    return {
      server, store, clinic, origin,
      async close() {
        const stopped = new Promise(resolve => server.close(resolve));
        server.closeAllConnections();
        await Promise.all([clinic.close(), stopped, vite?.close()]);
        store.close();
        release();
      }
    };
  } catch (error) {
    server.close();
    store?.close();
    release();
    throw error;
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const args = process.argv.slice(2);
  const application = await startServer({
    dev: args.includes("--dev"),
    port: args.includes("--port") ? args[args.indexOf("--port") + 1] : undefined
  });
  console.log("FlakeClinic is running at " + application.origin);
  const shutdown = async () => {
    await application.close();
    process.exit(0);
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}
