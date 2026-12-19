import type { MouseEvent as ReactMouseEvent } from "react";
import { audio } from "./audio";

let transitioning = false;

if (typeof window !== "undefined") {
  window.addEventListener("pageshow", () => {
    transitioning = false;
    document.querySelectorAll(".fc-handoff-veil").forEach((el) => el.remove());
  });
}

/**
 * Smooth single-origin veil transition from the Dusk Wave landing page (/)
 * into the live FlakeClinic app (/app/). Preserves modifier clicks for new tabs.
 */
export function navigateToClinic(
  href: string,
  event?: ReactMouseEvent<HTMLAnchorElement>
): void {
  if (!href.startsWith("/app")) return;
  if (
    event &&
    (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0)
  ) {
    return;
  }
  event?.preventDefault();
  if (transitioning) return;
  transitioning = true;

  try {
    sessionStorage.setItem("fc_seen_intro", "1");
  } catch {
    // Ignore restricted storage contexts
  }

  audio.whoosh();
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  if (reduced) {
    window.location.assign(href);
    return;
  }

  const veil = document.createElement("div");
  veil.className = "fc-handoff-veil";
  const track = document.createElement("div");
  track.className = "fc-handoff-track";
  const line = document.createElement("div");
  line.className = "fc-handoff-line";
  track.appendChild(line);
  veil.appendChild(track);
  document.body.appendChild(veil);

  requestAnimationFrame(() => {
    veil.classList.add("is-active");
  });

  window.setTimeout(() => {
    window.location.assign(href);
  }, 340);
}
