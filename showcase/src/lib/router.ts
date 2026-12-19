import { CLINIC_MODULES } from "../content/clinic";
import type { AppRoute } from "../store/useSceneStore";

export interface ParsedPath {
  route: Exclude<AppRoute, "loading">;
  slug: string | null;
  index: number | null;
}

export function parsePathname(pathname: string): ParsedPath {
  const clean = pathname.replace(/\/+$/, "") || "/";
  if (clean === "/works") {
    return { route: "works", slug: null, index: null };
  }
  const match = clean.match(/^\/works\/([a-z0-9-]+)$/);
  if (match) {
    const idx = CLINIC_MODULES.findIndex((m) => m.slug === match[1]);
    if (idx >= 0) return { route: "project", slug: match[1], index: idx };
  }
  return { route: "hero", slug: null, index: null };
}

export function pushRouteUrl(route: Exclude<AppRoute, "loading">, slug: string | null = null) {
  if (typeof window === "undefined") return;
  const target =
    route === "hero"
      ? "/"
      : route === "works"
        ? "/works"
        : `/works/${slug || CLINIC_MODULES[0].slug}`;
  if (window.location.pathname !== target) {
    window.history.pushState({ route, slug }, "", target);
  }
}
