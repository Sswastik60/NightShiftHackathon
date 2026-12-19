import { createHash } from "node:crypto";
import { ClinicError, hash, opaqueId, requireThat } from "./common.mjs";
import { allowedPath, discoverProjects, extractSnapshot } from "./snapshot.mjs";

const api = "https://api.github.com";
const site = "https://github.com";
const encode = encodeURIComponent;
const repoPattern = /^(?:https:\/\/github\.com\/)?([a-z\d][a-z\d-]{0,38}\/[a-z\d._-]{1,100}?)(?:\.git)?\/?$/i;
const shaPattern = /^[0-9a-f]{40}$/;

export function repositoryName(input) {
  const match = String(input || "").trim().match(repoPattern);
  requireThat(match && !/\/\.+$/.test(match[1]), "Enter a GitHub repository URL or owner/repository.");
  return match[1];
}

export function appManifest(origin, state) {
  return {
    url: site + "/settings/apps/new?state=" + encode(state),
    manifest: {
      name: "FlakeClinic-" + state.slice(0, 8),
      url: origin, public: false,
      description: "Run your existing test suites and review FlakeClinic's proposed fixes.",
      redirect_url: origin + "/auth/register",
      callback_urls: [origin + "/auth/github"],
      setup_url: origin + "/auth/installed",
      hook_attributes: { active: false },
      default_permissions: { contents: "write", pull_requests: "write", checks: "read", metadata: "read" }
    }
  };
}

export function signInUrl(app, origin, state, verifier) {
  const query = new URLSearchParams({
    client_id: app.clientId, redirect_uri: origin + "/auth/github",
    state, code_challenge: hash(verifier), code_challenge_method: "S256"
  });
  return site + "/login/oauth/authorize?" + query;
}

export function installUrl(app, state) {
  requireThat(/^[a-z0-9-]+$/i.test(app.slug), "Set GITHUB_APP_SLUG on the clinic server.");
  return site + "/apps/" + app.slug + "/installations/new?state=" + encode(state);
}

function githubError(status) {
  const messages = {
    401: "GitHub authorization expired. Reconnect GitHub to continue.",
    403: "GitHub denied access. Check repository permissions, branch rules and API usage limits.",
    404: "GitHub could not find that repository or branch. Check the name and grant the app access for private repositories.",
    409: "GitHub reported a conflict. Refresh the pull request or scan the latest commit.",
    405: "GitHub blocked the merge. Resolve outstanding checks or required reviews first.",
    422: "GitHub declined this change. Check the branch, permissions and existing pull requests.",
    429: "GitHub's rate limit was reached. Try again later."
  };
  return new ClinicError(messages[status] || "GitHub is unavailable. Please retry.", status >= 500 ? 502 : status);
}

export function createGitHub(fetchImpl = fetch) {
  async function call(path, { token, method = "GET", data, signal, oauth = false, archive = false } = {}) {
    const timeout = AbortSignal.timeout(archive ? 120_000 : 25_000);
    const options = {
      method, redirect: "manual", signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
      headers: {
        "User-Agent": "FlakeClinic", "Content-Type": "application/json",
        Accept: oauth ? "application/json" : "application/vnd.github+json",
        ...(token ? { Authorization: "Bearer " + token } : {})
      },
      ...(data ? { body: JSON.stringify(data) } : {})
    };
    let response;
    try {
      response = await fetchImpl((oauth ? site : api) + path, options);
      if (archive && response.status === 302) {
        const url = new URL(response.headers.get("location"));
        requireThat(url.origin === "https://codeload.github.com" && !url.username && !url.password, "Unexpected GitHub archive host.");
        // Never forward an authorization header to the signed download URL.
        response = await fetchImpl(url.href, { redirect: "error", signal: options.signal });
      }
    } catch (err) {
      if (err instanceof ClinicError || signal?.aborted) throw err;
      throw new ClinicError("Could not reach GitHub. Check the clinic server's connection.", 502);
    }
    if (!response.ok) throw githubError(response.status);
    if (archive) return response.body;
    if (response.status === 204) return {};
    return response.json();
  }

  async function list(token, path, key) {
    const rows = [];
    for (let page = 1; page <= 100; page++) {
      const data = await call(path + "?per_page=100&page=" + page, { token });
      const entries = key ? data[key] : data;
      rows.push(...entries);
      if (entries.length < 100) break;
    }
    return rows;
  }

  async function register(code) {
    requireThat(/^[\w-]{5,150}$/.test(code), "GitHub did not return a registration code.");
    const result = await call("/app-manifests/" + encode(code) + "/conversions", { method: "POST" });
    requireThat(result.client_id && result.client_secret && result.slug, "GitHub App registration was incomplete.");
    // Only use user-scoped tokens. Never keep an installation admin key.
    return { clientId: result.client_id, clientSecret: result.client_secret, slug: result.slug };
  }

  async function exchange(app, grant) {
    const result = await call("/login/oauth/access_token", {
      method: "POST", oauth: true,
      data: { client_id: app.clientId, client_secret: app.clientSecret, ...grant }
    });
    requireThat(result.access_token, "GitHub authorization expired. Connect GitHub again.", 401);
    return {
      token: result.access_token,
      refresh: result.refresh_token || null,
      expires: result.expires_in ? Date.now() + result.expires_in * 1000 : null
    };
  }

  async function user(token) {
    const { id, login } = await call("/user", { token });
    requireThat(id && login, "Could not identify this GitHub account.", 401);
    return { id: String(id), login };
  }

  async function repositories(token) {
    const installations = await list(token, "/user/installations", "installations");
    const repos = new Map();
    for (const install of installations) {
      if (install.suspended_at) continue;
      const items = await list(token, "/user/installations/" + install.id + "/repositories", "repositories");
      for (const item of items) {
        if (!item.disabled) repos.set(item.id, {
          name: item.full_name, private: item.private, defaultBranch: item.default_branch,
          canWrite: Boolean(!item.archived && item.permissions?.push)
        });
      }
    }
    return [...repos.values()].sort((a, b) => a.name.localeCompare(b.name));
  }

  async function branches(token, fullName) {
    const path = "/repos/" + repositoryName(fullName);
    const meta = await call(path, { token });
    const items = await list(token, path + "/branches");
    requireThat(items.length, "This repository has no branches yet.");
    return {
      name: meta.full_name, defaultBranch: meta.default_branch, private: meta.private,
      canWrite: Boolean(token && meta.permissions?.push && !meta.archived),
      branches: items.map(item => ({ name: item.name, sha: item.commit.sha }))
    };
  }

  async function inspect(token, fullName, branch) {
    requireThat(typeof branch === "string" && branch.length > 0 && branch.length <= 255 && !branch.includes(".."), "Choose a branch.");
    const path = "/repos/" + repositoryName(fullName);
    const ref = await call(path + "/branches/" + encode(branch), { token });
    requireThat(ref.name === branch && shaPattern.test(ref.commit.sha), "GitHub returned an unexpected branch.");
    const sha = ref.commit.sha;
    const tree = await call(path + "/git/trees/" + sha + "?recursive=1", { token });
    requireThat(!tree.truncated && tree.tree.length <= 25_000, "This repository is too large for the current worker (25,000 entries).");
    const files = tree.tree.filter(f => f.type === "blob" && f.mode !== "120000" && allowedPath(f.path));
    requireThat(files.every(file => file.size <= 12 * 1024 * 1024) &&
      files.reduce((size, item) => size + item.size, 0) < 100 * 1024 * 1024,
      "This worker supports up to 100 MB of source and 12 MB per file.");
    const paths = files.map(file => file.path);
    const manifests = {};
    const projects = discoverProjects(paths);
    const needed = new Set(projects.filter(p => p.runner !== "pytest").map(p => p.dir + "package.json"));
    for (const file of files.filter(f => needed.has(f.path) && f.size < 512_000).slice(0, 25)) {
      const blob = await call(path + "/git/blobs/" + file.sha, { token });
      try { manifests[file.path] = JSON.parse(Buffer.from(blob.content, "base64").toString()); }
      catch { /* Keep the detected file list. The worker validates the manifest before running. */ }
    }
    return { sha, projects: discoverProjects(paths, manifests) };
  }

  async function download(token, job, folder, signal) {
    requireThat(shaPattern.test(job.sha), "Missing source commit.");
    const stream = await call("/repos/" + repositoryName(job.repo) + "/tarball/" + job.sha, { token, signal, archive: true });
    return extractSnapshot(stream, folder, signal);
  }

  // Create one immutable commit per candidate. Record the commit before creating
  // the branch, so a disconnected browser can safely retry a partially finished PR.
  async function publish(token, job, item, changes, persist) {
    const path = "/repos/" + repositoryName(job.repo);
    const branch = "flakeclinic/" + job.id.slice(0, 12) + "-" + hash(item.id).slice(0, 10);
    const get = suffix => call(path + suffix, { token });
    const post = (suffix, data) => call(path + suffix, { method: "POST", token, data });
    const base = await get("/branches/" + encode(job.branch));
    requireThat(base.commit.sha === job.sha, "The source branch has changed. Run a fresh shift before publishing.", 409);
    const title = "Stabilize " + item.testFile.slice(0, 140);
    let head = item.publication?.sha;
    if (!head) {
      const parent = await get("/git/commits/" + job.sha);
      const originalTree = await get("/git/trees/" + parent.tree.sha + "?recursive=1");
      const tree = [];
      for (const change of changes) {
        const original = originalTree.tree.find(entry => entry.path === change.path);
        const expected = createHash("sha1").update("blob " + change.before.length + "\0").update(change.before).digest("hex");
        requireThat(original?.type === "blob" && ["100644", "100755"].includes(original.mode) && original.sha === expected,
          "A reviewed file differs from the original GitHub snapshot.", 409);
        tree.push({ path: change.path, content: change.content, type: "blob", mode: original.mode });
      }
      requireThat(tree.length > 0 && tree.length <= 6, "Invalid patch size.");
      const next = await post("/git/trees", { base_tree: parent.tree.sha, tree });
      const commit = await post("/git/commits", { tree: next.sha, parents: [job.sha], message: title });
      head = commit.sha;
      persist({ sha: head, branch });
    }
    let current;
    try { current = await get("/git/ref/heads/" + branch); }
    catch (error) { if (error.status !== 404) throw error; }
    if (current) requireThat(current.object.sha === head, "The review branch has changed. No files were overwritten.", 409);
    else await post("/git/refs", { ref: "refs/heads/" + branch, sha: head });
    const query = new URLSearchParams({ head: job.repo.split("/")[0] + ":" + branch, base: job.branch, state: "all" });
    const existing = await get("/pulls?" + query);
    const pr = existing[0] || await post("/pulls", {
      title, head: branch, base: job.branch,
      body: [
        "FlakeClinic observed " + item.initialPassed + "/" + item.initialTotal + " passing attempts.",
        "The proposed patch passed " + item.proofPassed + "/" + item.proofTotal + " consecutive verification runs.",
        "Review the diff and the SonarQube check before merging. No branch protection is bypassed."
      ].join("\n\n")
    });
    requireThat(pr.head.sha === head && pr.base.ref === job.branch && pr.state === "open", "The pull request is closed or has changed.", 409);
    persist({ sha: head, branch, number: pr.number, url: site + "/" + job.repo + "/pull/" + pr.number });
  }

  async function review(token, job, publication, action) {
    const path = "/repos/" + repositoryName(job.repo);
    const { sha, branch, number } = publication;
    requireThat(Number.isInteger(number) && shaPattern.test(sha), "Open a pull request first.");
    const prPath = path + "/pulls/" + number;
    const pr = await call(prPath, { token });
    requireThat(pr.head.sha === sha && pr.head.ref === branch && pr.base.ref === job.branch &&
      pr.head.repo?.full_name === job.repo && pr.base.repo?.full_name === job.repo,
      "The head or base changed. Inspect the pull request on GitHub.", 409);
    if (pr.merged) return { status: "APPROVED_MERGED", mergeCommit: pr.merge_commit_sha };
    if (pr.state === "closed") return { status: "REVERTED" };
    if (action === "discard") {
      await call(prPath, { token, method: "PATCH", data: { state: "closed" } });
      return { status: "REVERTED" };
    }
    const checks = await listChecks(path, sha, token);
    const sonar = checks.filter(run => /^(?:sonarcloud|sonarqubecloud|sonarqube-cloud)$/i.test(run.app?.slug));
    const passed = Boolean(sonar.length) && sonar.every(run => run.status === "completed" && run.conclusion === "success");
    const ready = passed && !pr.draft && pr.mergeable === true && pr.mergeable_state === "clean" && pr.base.sha === job.sha;
    const gate = {
      sonar: !sonar.length ? "Missing" : passed ? "Passed" : sonar.some(r => r.status !== "completed") ? "Pending" : "Failed",
      branch: pr.base.sha !== job.sha ? "Base changed" : pr.mergeable_state || "unknown",
      ready, checkedAt: Date.now()
    };
    if (action !== "merge") return { gate };
    requireThat(ready, "The SonarQube check, source commit and GitHub merge requirements must all pass. Refresh checks.", 409);
    const result = await call(prPath + "/merge", { token, method: "PUT", data: { sha } });
    requireThat(result.merged, "GitHub did not merge the pull request. Check the repository rules.", 409);
    return { status: "APPROVED_MERGED", gate, mergeCommit: result.sha };
  }

  async function listChecks(path, sha, token) {
    return list(token, path + "/commits/" + sha + "/check-runs", "check_runs");
  }

  return { register, exchange, user, repositories, branches, inspect, download, publish, review };
}

export function createAuthFlow(type) {
  return { type, state: opaqueId(), verifier: opaqueId(), expires: Date.now() + 10 * 60_000 };
}
