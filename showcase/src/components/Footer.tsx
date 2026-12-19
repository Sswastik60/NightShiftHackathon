import { useId } from "react";
import { STUDIO } from "../content/clinic";
import { audio } from "../lib/audio";
import { navigateToClinic } from "../lib/handoff";
import { pushRouteUrl } from "../lib/router";
import { useSceneStore } from "../store/useSceneStore";

interface FooterProps {
  onScrollTo: (section: "hero" | "works", idx?: number) => void;
}

export function Footer({ onScrollTo }: FooterProps) {
  const setRoute = useSceneStore((s) => s.setRoute);
  const uid = useId().replace(/:/g, "");
  const gradId = `fc-dusk-refl-${uid}`;
  const fadeId = `fc-dusk-fade-${uid}`;
  const maskId = `fc-dusk-mask-${uid}`;

  return (
    <footer className="site-footer">
      <div className="footer-cols">
        <div className="footer-col">
          <h4 className="mono">Navigate</h4>
          <ul>
            <li>
              <button
                type="button"
                onClick={() => {
                  audio.duck(false);
                  setRoute("hero");
                  pushRouteUrl("hero");
                  onScrollTo("hero");
                }}
              >
                Hero Stage
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => {
                  audio.duck(false);
                  setRoute("works");
                  pushRouteUrl("works");
                  onScrollTo("works", 0);
                }}
              >
                8 Modules
              </button>
            </li>
          </ul>
        </div>

        <div className="footer-col">
          <h4 className="mono">FlakeClinic</h4>
          <ul>
            <li>
              <a href={STUDIO.liveAppUrl} onClick={(e) => navigateToClinic(STUDIO.liveAppUrl, e)}>
                Open App →
              </a>
            </li>
            <li>
              <a href="/app/#connect" onClick={(e) => navigateToClinic("/app/#connect", e)}>
                Connect Repo →
              </a>
            </li>
            <li>
              <a href="/app/#report" onClick={(e) => navigateToClinic("/app/#report", e)}>
                Morning Report →
              </a>
            </li>
          </ul>
        </div>

        <div className="footer-col">
          <h4 className="mono">Resources</h4>
          <ul>
            <li>
              <a href={STUDIO.githubUrl} target="_blank" rel="noreferrer">
                GitHub ↗
              </a>
            </li>
            <li>
              <a
                href="https://sonarcloud.io/project/overview?id=Sswastik60_NightShiftHackathon"
                target="_blank"
                rel="noreferrer"
              >
                SonarQube Cloud ↗
              </a>
            </li>
          </ul>
        </div>
      </div>

      {/* Tight fitted full-width SVG brand wordmark (off-white fill, teal-to-coral sweep only in reflection) */}
      <div className="footer-wordmark-wrap">
        <svg
          className="footer-wordmark-svg"
          viewBox="0 0 1200 165"
          role="img"
          aria-label="FlakeClinic"
        >
          <text
            x="0"
            y="142"
            textLength="1200"
            lengthAdjust="spacingAndGlyphs"
            fill="#F4F7F5"
            fontFamily="Inter Tight Variable, Inter Tight, system-ui, sans-serif"
            fontWeight="600"
            fontSize="168"
            letterSpacing="-6"
          >
            FLAKECLINIC
          </text>
        </svg>

        <svg
          className="footer-wordmark-reflection"
          viewBox="0 0 1200 68"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#0f4a42" />
              <stop offset="44%" stopColor="#2fb5a5" />
              <stop offset="72%" stopColor="#4fd18b" />
              <stop offset="100%" stopColor="#ff6f59" />
            </linearGradient>
            <linearGradient id={fadeId} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#F4F7F5" stopOpacity="0.95" />
              <stop offset="88%" stopColor="#F4F7F5" stopOpacity="0" />
            </linearGradient>
            <mask id={maskId}>
              <rect x="0" y="0" width="1200" height="68" fill={`url(#${fadeId})`} />
            </mask>
          </defs>
          <g mask={`url(#${maskId})`}>
            <g transform="translate(0, 62) scale(1, -0.44)">
              <text
                x="0"
                y="142"
                textLength="1200"
                lengthAdjust="spacingAndGlyphs"
                fill={`url(#${gradId})`}
                fontFamily="Inter Tight Variable, Inter Tight, system-ui, sans-serif"
                fontWeight="600"
                fontSize="168"
                letterSpacing="-6"
              >
                FLAKECLINIC
              </text>
            </g>
          </g>
        </svg>
      </div>

      <div className="footer-bottom mono">
        <span>© 2026 FlakeClinic</span>
        <span>Omega · Tirion · Docker · SonarQube</span>
      </div>
    </footer>
  );
}
