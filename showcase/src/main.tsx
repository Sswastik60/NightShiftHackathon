import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/tokens.css";
import "./styles/global.css";
import { App } from "./App";

// Preserve legacy root bookmarks (e.g. /#connect, /#report, /#agents) cleanly under /app/
if (/^#(agents|connect|report|street|clinic)(\/|$)/.test(window.location.hash)) {
  window.location.replace("/app/" + window.location.hash);
} else {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
}
