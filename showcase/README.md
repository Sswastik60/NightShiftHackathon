# FlakeClinic v2.0 — Dusk Wave 3D Showcase

Interactive **React + React Three Fiber + GSAP + Lenis** showcase for **FlakeClinic** (WeMakeDevs Night Shift Hackathon), linked directly to the live Zerops deployment (`https://app-1ab4-5173.prg1.zerops.app`).

## Features
- **Single persistent `<Canvas>`** driven by a Zustand state machine (`loading -> hero -> works -> project`).
- **Dusk Wave optical-glass look:** Near-black teal base (`#030807`), backlit emerald-teal `MeshTransmissionMaterial` cross with thin-film iridescence, coral sunset rim (`#ff6f59`), Gaussian volumetric beams, feathered reflective floor, and coral horizon line.
- **8-Module Glass Stack:** Per-module alternating hues (`emerald` / `teal-bright` / `coral`) shifting the scene haze & key light live (~800ms ease), procedural canvas diagrams, custom `View` ring cursor, keyboard arrow navigation, and nested mouse-wheel scrolling inside module deep-dives with hidden scrollbars globally.
- **Direct Live Links:** `Open FlakeClinic ↗`, `Run a Scan ↗`, and `Morning Report ↗` connect straight to `https://app-1ab4-5173.prg1.zerops.app` (`#connect`, `#report`).
- **Debug Panel:** Append `?debug` to adjust lighting, haze, transmission, iridescence, bloom, particle count, and global color intensity live.
- **Accessibility & Performance:** Razor-sharp DOM typography above WebGL (`18.69:1` hero contrast), `SMAA`, radial-only chromatic aberration, `prefers-reduced-motion` support, adaptive `PerformanceMonitor` quality scaling, and static HTML fallback if WebGL is unavailable.

## Quick Start
```bash
npm install
npm run dev       # http://127.0.0.1:5180  (?debug for live shader GUI)
npm run build     # Type-check + production bundle in dist/
npm run preview   # Serve dist/ on http://127.0.0.1:5180
```

All copy, links, metrics, and module entries live in `src/content/clinic.ts`. Theme tokens live in `src/styles/tokens.css` and are mirrored in `src/lib/palette.ts`.
