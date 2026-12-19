import { requireThat } from "./common.mjs";
import { appManifest, createAuthFlow, installUrl, signInUrl } from "./github.mjs";

export function authentication({ store, github, origin, app, local = true, publicMode = false, allowedUsers = [] }) {
  const refreshing = new Map();
  const credentials = () => app || store.secret("github-app");
  const begin = (session, type) => {
    const flow = createAuthFlow(type);
    session.flow = flow;
    store.saveSession(session);
    return flow;
  };

  function start(session, install = false) {
    const settings = credentials();
    if (!settings) {
      requireThat(local, "The server owner must configure a GitHub App before remote sign-in.", 503);
      return appManifest(origin, begin(session, "register").state);
    }
    if (install) return { url: installUrl(settings, begin(session, "install").state) };
    const flow = begin(session, "login");
    return { url: signInUrl(settings, origin, flow.state, flow.verifier) };
  }

  async function callback(session, path, params) {
    const expected = { "/auth/register": "register", "/auth/installed": "install", "/auth/github": "login" }[path];
    const flow = session.flow;
    requireThat(expected && flow?.type === expected && flow.expires > Date.now() && flow.state === params.get("state"),
      "Your GitHub sign-in link expired. Please try again.", 403);
    delete session.flow;
    store.saveSession(session);
    requireThat(!params.get("error"), "GitHub authorization was cancelled.");
    if (expected === "register") {
      requireThat(local && !credentials(), "A GitHub App has already been configured.", 409);
      const registered = await github.register(params.get("code"));
      requireThat(!credentials(), "A GitHub App has already been configured.", 409);
      store.setSecret("github-app", registered);
      return start(session, true);
    }
    if (expected === "install") return start(session);
    const code = params.get("code");
    requireThat(code, "GitHub did not return a sign-in code.");
    const grant = await github.exchange(credentials(), {
      code, code_verifier: flow.verifier, redirect_uri: origin + "/auth/github"
    });
    const user = await github.user(grant.token);
    requireThat(local || publicMode || allowedUsers.includes("*") || allowedUsers.includes(user.login.toLowerCase()),
      "This account isn't on the clinic's access list.", 403);
    const rotated = store.createSession(user);
    store.setSecret(rotated.session.owner, grant);
    store.transfer(session.owner, rotated.session.owner);
    store.destroySession(session);
    return { url: "/app/#connect", ...rotated };
  }

  async function tokenFor(owner) {
    const grant = store.secret(owner);
    requireThat(owner.startsWith("github:") && grant?.token, "Reconnect your GitHub account.", 401);
    if (!grant.expires || grant.expires > Date.now() + 90_000) return grant.token;
    requireThat(grant.refresh, "Your GitHub session expired. Connect again.", 401);
    if (!refreshing.has(owner)) {
      refreshing.set(owner, github.exchange(credentials(), { grant_type: "refresh_token", refresh_token: grant.refresh })
        .then(next => {
          requireThat(store.secret(owner)?.token === grant.token, "Your session changed. Please sign in again.", 401);
          store.setSecret(owner, next);
          return next.token;
        }).finally(() => refreshing.delete(owner)));
    }
    return refreshing.get(owner);
  }

  return { credentials, start, callback, tokenFor };
}
