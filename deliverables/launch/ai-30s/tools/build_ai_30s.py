#!/usr/bin/env python3
"""Generate the FlakeClinic v2.0 30s AI-Video-Backed HyperFrames project (SF UI Display everywhere)."""
from __future__ import annotations

import html
import json
from pathlib import Path

BASE = Path(r"C:\Users\91700\Desktop\PROJECT\NIGHT_SHIFT_HACKATHON\deliverables\launch\ai-30s")
PROJ = BASE / "project"
COMP = PROJ / "compositions"
TIMINGS = json.loads((BASE / "qa" / "timings.json").read_text(encoding="utf-8"))

FONT_CSS = """
@font-face {
  font-family: 'SF UI Display';
  src: url('assets/fonts/SFUIDisplay-Regular.otf') format('opentype');
  font-weight: 400;
  font-style: normal;
  font-display: block;
}
@font-face {
  font-family: 'SF UI Display';
  src: url('assets/fonts/SFUIDisplay-Black.otf') format('opentype');
  font-weight: 900;
  font-style: normal;
  font-display: block;
}
:root {
  --font-sf: 'SF UI Display', -apple-system, BlinkMacSystemFont, sans-serif;
  --ink: #0B1210;
  --ink-muted: rgba(11, 18, 16, 0.72);
  --emerald-dark: #0A684F;
  --vermilion: #C9361F;
  --fg: #F5F7F6;
  --fg-muted: rgba(245, 247, 246, 0.78);
  --emerald: #49D697;
  --coral: #FF6448;
}
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { font-family: var(--font-sf); font-synthesis: none; }
"""

CHECK_SVG = (
    '<svg width="42" height="42" viewBox="0 0 24 24" fill="none" '
    'style="display:inline-block;vertical-align:middle;flex-shrink:0;" aria-hidden="true">'
    '<path id="chk-path" d="M5 12.5L9.5 17L19 7.5" stroke="{color}" stroke-width="2.8" '
    'stroke-linecap="round" stroke-linejoin="round"/></svg>'
)

CROSS_SVG = (
    '<svg width="38" height="38" viewBox="0 0 24 24" fill="none" '
    'style="display:inline-block;vertical-align:middle;flex-shrink:0;" aria-hidden="true">'
    '<path d="M6.5 6.5L17.5 17.5M17.5 6.5L6.5 17.5" stroke="{color}" stroke-width="2.8" '
    'stroke-linecap="round"/></svg>'
)

ARROW_SVG = (
    '<svg width="28" height="22" viewBox="0 0 24 20" fill="none" '
    'style="display:inline-block;vertical-align:middle;flex-shrink:0;margin:0 6px;" aria-hidden="true">'
    '<path d="M2 10H20M14 4L20.5 10L14 16" stroke="{color}" stroke-width="2.4" '
    'stroke-linecap="round" stroke-linejoin="round"/></svg>'
)


def write_comp(name: str, body: str) -> None:
    COMP.mkdir(parents=True, exist_ok=True)
    (COMP / f"{name}.html").write_text(body.strip() + "\n", encoding="utf-8")


# 1. Swap editorial-flash-overlay.html to local GSAP + refined opacity (0.45 wash) so it enhances Clip 2 burst cleanly
flash_path = COMP / "editorial-flash-overlay.html"
if flash_path.exists():
    flash_html = flash_path.read_text(encoding="utf-8")
    flash_html = flash_html.replace(
        '<script src="https://cdn.jsdelivr.net/npm/gsap@3.14.2/dist/gsap.min.js"></script>',
        '<script src="assets/lib/gsap.min.js"></script>',
    )
    flash_html = flash_html.replace("opacity: 0.92, duration: 0.04", "opacity: 0.24, duration: 0.04")
    flash_html = flash_html.replace("opacity: 1, scale: 1, rotation: -5", "opacity: 0.36, scale: 1, rotation: -5")
    flash_html = flash_html.replace("opacity: 0.9, xPercent: 8", "opacity: 0.32, xPercent: 8")
    flash_path.write_text(flash_html, encoding="utf-8")


# 2. act1-desk.html (0.00 - 2.45s): Centered INSIDE Gemini's floating green selection box above the laptop!
write_comp(
    "act1-desk",
    f"""
<template>
  <style>
    {FONT_CSS}
    #root {{
      position: absolute; inset: 0; overflow: hidden; background: transparent;
      font-family: var(--font-sf); font-synthesis: none; pointer-events: none;
    }}
    .box-stage {{
      position: absolute; left: 735px; top: 214px; width: 450px; height: 382px;
      display: flex; align-items: center; justify-content: center;
    }}
    .state {{
      position: absolute; inset: 0;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      text-align: center; gap: 10px;
    }}
    .kicker {{
      font-size: 30px; font-weight: 400; letter-spacing: 0.06em; color: rgba(11, 18, 16, 0.74);
    }}
    .num-row {{
      display: flex; align-items: center; justify-content: center; gap: 12px;
      font-size: 108px; font-weight: 900; letter-spacing: -0.02em; line-height: 0.94;
      color: var(--ink); font-variant-numeric: tabular-nums;
    }}
    .sub-green {{
      font-size: 46px; font-weight: 400; letter-spacing: -0.015em; color: var(--emerald-dark); line-height: 1.08;
    }}
    .cmd-line {{
      margin-top: 8px; padding-top: 12px; border-top: 1.5px solid rgba(10, 104, 79, 0.35);
      font-size: 30px; font-weight: 400; letter-spacing: -0.01em; color: var(--ink);
      white-space: nowrap;
    }}
    .cmd-strike {{
      position: absolute; left: 0; right: 0; top: 50%; height: 3px; background: var(--vermilion);
      opacity: 0; transform-origin: 0% 50%;
    }}
  </style>
  <div id="root" data-composition-id="act1-desk" data-width="1920" data-height="1080">
    <div class="box-stage" id="a1-box">
      <div id="a1-pass" class="state">
        <div class="kicker" id="a1-kick">LOCAL · 7a9f3c2</div>
        <div class="num-row" id="a1-num">{CHECK_SVG.format(color="#0A684F")}<span>247</span></div>
        <div class="sub-green" id="a1-sub">tests passed</div>
        <div class="cmd-line" id="a1-cmd" style="position:relative;">git push origin main<span id="a1-strike" class="cmd-strike"></span></div>
      </div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({{ paused: true }});
    // Track subtle camera push in Clip 1 (0 -> 2.45s)
    tl.fromTo("#a1-box", {{ scale: 0.96, y: 8 }}, {{ scale: 1.04, y: -10, duration: 2.26, ease: "power1.inOut" }}, 0);
    // Exact VO "Fails on yours." at 2.00s + glitch SFX at 1.96s: color-snap to vermilion & strike as room plunges dark!
    tl.to("#a1-num, #a1-sub", {{ color: "#C9361F", duration: 0.08 }}, 1.96);
    tl.to("#chk-path", {{ attr: {{ stroke: "#C9361F" }}, duration: 0.08 }}, 1.96);
    tl.fromTo("#a1-strike", {{ opacity: 1, scaleX: 0 }}, {{ scaleX: 1, duration: 0.16, ease: "expo.out" }}, 1.96);
    tl.to("#a1-box", {{ autoAlpha: 0, duration: 0.18, ease: "power2.in" }}, 2.26);
    window.__timelines["act1-desk"] = tl;
  </script>
</template>
""",
)


# 3. act2-tunnel.html (2.45 - 7.00s): Centered INSIDE Gemini's dark glass square aperture flanked by glowing coral/teal waves!
write_comp(
    "act2-tunnel",
    f"""
<template>
  <style>
    {FONT_CSS}
    #root {{
      position: absolute; inset: 0; overflow: hidden; background: transparent;
      font-family: var(--font-sf); font-synthesis: none; pointer-events: none; color: var(--fg);
    }}
    .aperture {{
      position: absolute; left: 650px; top: 270px; width: 620px; height: 500px;
      display: flex; align-items: center; justify-content: center;
    }}
    .layer {{
      position: absolute; inset: 0;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      text-align: center; gap: 15px;
    }}
    #a2-b {{ opacity: 0; visibility: hidden; }}
    .eyebrow {{
      font-size: 28px; font-weight: 400; letter-spacing: 0.12em; color: var(--fg-muted);
    }}
    .ci-file {{
      font-size: 46px; font-weight: 900; letter-spacing: -0.018em; color: var(--fg);
      line-height: 1.08;
    }}
    .ci-fail {{
      display: flex; align-items: center; justify-content: center; gap: 12px;
      font-size: 62px; font-weight: 900; letter-spacing: -0.02em; color: var(--coral);
      line-height: 1.0;
    }}
    .hairline {{
      width: 120px; height: 2px; background: rgba(255, 100, 72, 0.55); margin: 4px 0;
    }}
    .blocked {{
      font-size: 32px; font-weight: 400; letter-spacing: 0.04em; color: #FF9A87;
    }}
    .clock-row {{
      display: flex; align-items: center; justify-content: center;
      font-size: 48px; font-weight: 900; letter-spacing: -0.018em;
      font-variant-numeric: tabular-nums; color: var(--fg); white-space: nowrap;
    }}
    .same-line {{
      font-size: 30px; font-weight: 400; letter-spacing: -0.005em; color: var(--fg-muted);
    }}
    .runs {{
      display: flex; align-items: center; justify-content: center; gap: 12px;
      margin-top: 6px;
    }}
    .run-pill {{
      width: 108px; padding: 11px 0; border-radius: 999px;
      font-size: 28px; font-weight: 900; letter-spacing: 0.03em;
      border: 1.5px solid rgba(245, 247, 246, 0.25);
      background: rgba(12, 18, 17, 0.65); color: rgba(245, 247, 246, 0.45);
      opacity: 0.40;
    }}
    .diff-line {{
      font-size: 38px; font-weight: 900; letter-spacing: -0.015em;
      color: var(--coral); margin-top: 6px; opacity: 0;
    }}
  </style>
  <div id="root" data-composition-id="act2-tunnel" data-width="1920" data-height="1080">
    <div class="aperture" id="a2-ap">
      <div id="a2-a" class="layer">
        <div class="eyebrow">CI RUN · 7a9f3c2</div>
        <div class="ci-file">payments.test.ts</div>
        <div class="ci-fail">{CROSS_SVG.format(color="#FF6448")}<span>failed.</span></div>
        <div class="hairline"></div>
        <div class="blocked">Release blocked</div>
      </div>
      <div id="a2-b" class="layer">
        <div class="clock-row"><span>11:48 PM</span>{ARROW_SVG.format(color="#FF6448")}<span>2:14 AM</span></div>
        <div class="same-line">Same code. Same commit.</div>
        <div class="runs">
          <div id="r1" class="run-pill">FAIL</div>
          <div id="r2" class="run-pill">FAIL</div>
          <div id="r3" class="run-pill">PASS</div>
          <div id="r4" class="run-pill">FAIL</div>
        </div>
        <div id="diff-word" class="diff-line">Different result.</div>
      </div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({{ paused: true }});
    // Beat A (global 2.45 - 3.60s -> local 0.00 - 1.15s) visible immediately on cut for crisp 1.05s+ hold!
    tl.fromTo("#a2-a", {{ autoAlpha: 1, scale: 0.96 }}, {{ autoAlpha: 1, scale: 1.0, duration: 0.24, ease: "expo.out" }}, 0.0);
    tl.to("#a2-a", {{ autoAlpha: 0, y: -12, duration: 0.16, ease: "power2.in" }}, 0.98);

    // Beat B (global 3.60 - 7.00s -> local 1.15 - 4.55s)
    tl.fromTo("#a2-b", {{ autoAlpha: 0, y: 14 }}, {{ autoAlpha: 1, y: 0, duration: 0.24, ease: "expo.out" }}, 1.15);
    // Sync 4 run pills to exact audio clicks (global 3.75, 4.55, 5.38, 6.15 -> local 1.30, 2.10, 2.93, 3.70)
    tl.to("#r1", {{ opacity: 1, color: "#FF6448", borderColor: "#FF6448", backgroundColor: "rgba(255,100,72,0.16)", scale: 1.06, duration: 0.14, ease: "expo.out" }}, 1.30);
    tl.to("#r1", {{ scale: 1.0, duration: 0.16 }}, 1.44);
    tl.to("#r2", {{ opacity: 1, color: "#FF6448", borderColor: "#FF6448", backgroundColor: "rgba(255,100,72,0.16)", scale: 1.06, duration: 0.14, ease: "expo.out" }}, 2.10);
    tl.to("#r2", {{ scale: 1.0, duration: 0.16 }}, 2.24);
    tl.to("#r3", {{ opacity: 1, color: "#49D697", borderColor: "#49D697", backgroundColor: "rgba(73,214,151,0.16)", scale: 1.06, duration: 0.14, ease: "expo.out" }}, 2.93);
    tl.to("#r3", {{ scale: 1.0, duration: 0.16 }}, 3.07);
    tl.to("#r4", {{ opacity: 1, color: "#FF6448", borderColor: "#FF6448", backgroundColor: "rgba(255,100,72,0.16)", scale: 1.06, duration: 0.14, ease: "expo.out" }}, 3.70);
    tl.to("#r4", {{ scale: 1.0, duration: 0.16 }}, 3.84);
    // "Different result." global 5.33s -> local 2.88s
    tl.fromTo("#diff-word", {{ opacity: 0, y: 10 }}, {{ opacity: 1, y: 0, duration: 0.24, ease: "expo.out" }}, 2.88);
    // Subtle restrained push so clock stays well inside dark glass aperture
    tl.to("#a2-ap", {{ scale: 1.02, duration: 3.10, ease: "power1.inOut" }}, 1.15);
    tl.to("#a2-b", {{ autoAlpha: 0, duration: 0.24, ease: "power2.in" }}, 4.26);
    window.__timelines["act2-tunnel"] = tl;
  </script>
</template>
""",
)


# 4. act3-corridor.html (7.00 - 9.65s): Inside Gemini's glowing red wireframe rectangle rushing into the white aperture!
write_comp(
    "act3-corridor",
    f"""
<template>
  <style>
    {FONT_CSS}
    #root {{
      position: absolute; inset: 0; overflow: hidden; background: transparent;
      font-family: var(--font-sf); font-synthesis: none; pointer-events: none; color: var(--fg);
    }}
    .portal {{
      position: absolute; left: 620px; top: 420px; width: 680px; height: 270px;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      text-align: center; gap: 10px;
    }}
    .line1 {{
      font-size: 40px; font-weight: 400; letter-spacing: -0.015em; color: rgba(245, 247, 246, 0.90);
      line-height: 1.1;
    }}
    .line2 {{
      font-size: 62px; font-weight: 900; letter-spacing: -0.018em; color: var(--fg);
      line-height: 1.04;
    }}
  </style>
  <div id="root" data-composition-id="act3-corridor" data-width="1920" data-height="1080">
    <div id="a3-portal" class="portal">
      <div id="a3-l1" class="line1">If you build software,</div>
      <div id="a3-l2" class="line2">you&#x27;ve lived this.</div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({{ paused: true }});
    tl.fromTo("#a3-l1", {{ opacity: 0, y: 12 }}, {{ opacity: 1, y: 0, duration: 0.34, ease: "expo.out" }}, 0.02);
    // "you've lived this." global 8.16s -> local 1.16s
    tl.fromTo("#a3-l2", {{ opacity: 0, y: 14, scale: 0.96 }}, {{ opacity: 1, y: 0, scale: 1, duration: 0.30, ease: "expo.out" }}, 1.12);
    tl.fromTo("#a3-portal", {{ scale: 0.95 }}, {{ scale: 1.03, duration: 2.30, ease: "power1.inOut" }}, 0.0);
    // Clear cleanly BEFORE bright cream portal zooms full-frame at 9.65s (non-overlapping!)
    tl.to("#a3-portal", {{ autoAlpha: 0, scale: 1.08, duration: 0.24, ease: "power2.in" }}, 2.34);
    window.__timelines["act3-corridor"] = tl;
  </script>
</template>
""",
)


# 5. act4-stat.html (10.00 - 16.25s): Warm Swiss archival paper (ILLUSTRATIVE OFF at 10.00s!)
write_comp(
    "act4-stat",
    f"""
<template>
  <style>
    {FONT_CSS}
    #root {{
      position: absolute; inset: 0; overflow: hidden; background: transparent;
      font-family: var(--font-sf); font-synthesis: none; pointer-events: none; color: var(--ink);
    }}
    .phase {{
      position: absolute; inset: 0;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      padding-bottom: 120px;
    }}
    #a4-def {{ text-align: center; gap: 22px; }}
    .def-eye {{
      font-size: 28px; font-weight: 400; letter-spacing: 0.18em; color: rgba(11, 18, 16, 0.56);
    }}
    .def-hero {{
      font-size: 108px; font-weight: 900; letter-spacing: -0.022em; line-height: 1.0;
      color: var(--ink);
    }}
    #a4-data {{ opacity: 0; visibility: hidden; gap: 48px; }}
    .stats-grid {{
      display: flex; align-items: center; justify-content: center; gap: 84px;
      width: 1520px;
    }}
    .stat-col {{
      flex: 1; display: flex; flex-direction: column; align-items: center; text-align: center; gap: 14px;
    }}
    .big-num {{
      font-size: 152px; font-weight: 900; letter-spacing: -0.026em; line-height: 0.96;
      font-variant-numeric: tabular-nums; white-space: nowrap;
    }}
    .big-red {{ color: var(--vermilion); }}
    .big-ink {{ color: var(--ink); }}
    .stat-main {{
      font-size: 38px; font-weight: 900; letter-spacing: -0.012em; color: var(--ink); line-height: 1.12;
    }}
    .stat-sub {{
      font-size: 32px; font-weight: 400; letter-spacing: -0.005em; color: var(--ink-muted); line-height: 1.18;
    }}
    .v-divider {{
      width: 1.5px; height: 240px; background: rgba(11, 18, 16, 0.22); flex-shrink: 0;
    }}
    .source-bar {{
      display: flex; flex-direction: column; align-items: center; gap: 18px;
    }}
    .h-rule {{
      width: 160px; height: 2px; background: rgba(11, 18, 16, 0.28);
    }}
    .source-txt {{
      font-size: 28px; font-weight: 400; letter-spacing: 0.12em; color: rgba(11, 18, 16, 0.72);
    }}
  </style>
  <div id="root" data-composition-id="act4-stat" data-width="1920" data-height="1080">
    <div id="a4-def" class="phase">
      <div class="def-eye">THE REAL COST</div>
      <div class="def-hero">It&#x27;s called a flaky test.</div>
    </div>
    <div id="a4-data" class="phase" data-layout-allow-overflow>
      <div class="stats-grid">
        <div class="stat-col" id="a4-c1">
          <div class="big-num big-red">~15%</div>
          <div class="stat-main">of Jira backend failures</div>
          <div class="stat-sub">come from flaky tests</div>
        </div>
        <div class="v-divider" id="a4-div"></div>
        <div class="stat-col" id="a4-c2">
          <div class="big-num big-ink" id="a4-counter">0+</div>
          <div class="stat-main">developer hours wasted</div>
          <div class="stat-sub">every year on reruns</div>
        </div>
      </div>
      <div class="source-bar" id="a4-src">
        <div class="h-rule"></div>
        <div class="source-txt">SOURCE · ATLASSIAN ENGINEERING BLOG · DEC 8, 2025</div>
      </div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({{ paused: true }});
    // Phase A (global 10.00 - 11.65s -> local 0.00 - 1.65s)
    tl.fromTo("#a4-def", {{ autoAlpha: 0, y: 18 }}, {{ autoAlpha: 1, y: 0, duration: 0.34, ease: "expo.out" }}, 0.04);
    tl.to("#a4-def", {{ autoAlpha: 0, y: -16, duration: 0.24, ease: "power2.in" }}, 1.42);

    // Phase B (global 11.65 - 16.20s -> local 1.65 - 6.20s)
    tl.set("#a4-data", {{ autoAlpha: 1 }}, 1.66);
    tl.fromTo("#a4-c1", {{ opacity: 0, y: 20 }}, {{ opacity: 1, y: 0, duration: 0.36, ease: "expo.out" }}, 1.66);
    tl.fromTo("#a4-div", {{ scaleY: 0 }}, {{ scaleY: 1, duration: 0.32, ease: "expo.out", transformOrigin: "50% 50%" }}, 1.72);
    tl.fromTo("#a4-c2", {{ opacity: 0, y: 20 }}, {{ opacity: 1, y: 0, duration: 0.36, ease: "expo.out" }}, 1.76);
    tl.fromTo("#a4-src", {{ opacity: 0, y: 12 }}, {{ opacity: 1, y: 0, duration: 0.34, ease: "expo.out" }}, 1.88);

    // Deterministic counter roll-up 0 -> 150,000+ synced to rapid clicks (global 11.82 - 13.45 -> local 1.82 - 3.45)
    const counterEl = document.getElementById("a4-counter");
    const cObj = {{ val: 0 }};
    tl.to(cObj, {{
      val: 150000,
      duration: 1.62,
      ease: "power3.out",
      onUpdate: () => {{
        const rounded = Math.round(cObj.val / 1000) * 1000;
        counterEl.textContent = rounded.toLocaleString("en-US") + "+";
      }},
      onComplete: () => {{
        counterEl.textContent = "150,000+";
      }}
    }}, 1.82);

    // Subtle slow breathe + clean exit RIGHT BEFORE obsidian canyon waves arrive (global 16.10s -> local 6.10s)
    tl.to("#a4-data", {{ scale: 1.022, duration: 4.0, ease: "power1.inOut" }}, 1.85);
    tl.to("#a4-data", {{ autoAlpha: 0, duration: 0.24, ease: "power2.in" }}, 5.88);
    window.__timelines["act4-stat"] = tl;
  </script>
</template>
""",
)


# 6. act5-burst.html (17.50 - 19.98s): Left sunlit sky next to 3D glass prism blocks & emerald waves!
write_comp(
    "act5-burst",
    f"""
<template>
  <style>
    {FONT_CSS}
    #root {{
      position: absolute; inset: 0; overflow: hidden; background: transparent;
      font-family: var(--font-sf); font-synthesis: none; pointer-events: none; color: var(--ink);
    }}
    .sky-lockup {{
      position: absolute; left: 112px; top: 300px; width: 660px;
      display: flex; flex-direction: column; gap: 20px;
    }}
    .eyebrow {{
      font-size: 28px; font-weight: 400; letter-spacing: 0.20em; color: var(--emerald-dark);
    }}
    .hero {{
      font-size: 112px; font-weight: 900; letter-spacing: -0.024em; line-height: 0.98;
      color: var(--ink);
    }}
    .rule {{
      width: 120px; height: 4px; background: var(--emerald-dark); transform-origin: 0% 50%;
    }}
  </style>
  <div id="root" data-composition-id="act5-burst" data-width="1920" data-height="1080">
    <div id="a5-lockup" class="sky-lockup">
      <div class="eyebrow">FLAKECLINIC</div>
      <div class="hero">So we built<br/>the fix.</div>
      <div id="a5-rule" class="rule"></div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({{ paused: true }});
    // VO "So we built the fix." starts 17.53s -> local 0.03s!
    tl.fromTo("#a5-lockup", {{ opacity: 0, y: 24 }}, {{ opacity: 1, y: 0, duration: 0.42, ease: "expo.out" }}, 0.14);
    tl.fromTo("#a5-rule", {{ scaleX: 0 }}, {{ scaleX: 1, duration: 0.48, ease: "expo.out" }}, 0.30);
    // Start drift strictly after entrance completes (0.56s) -> zero tween overlap!
    tl.to("#a5-lockup", {{ y: -14, duration: 1.60, ease: "power1.inOut" }}, 0.56);
    tl.to("#a5-lockup", {{ autoAlpha: 0, duration: 0.26, ease: "power2.in" }}, 2.18);
    window.__timelines["act5-burst"] = tl;
  </script>
</template>
""",
)


# 7. act6-reveal.html (20.00 - 30.00s): Ivory blueprint top-bar -> Eclipse -> Dark Cosmos Left Keynote Lockup beside right 3D crystal cross!
write_comp(
    "act6-reveal",
    f"""
<template>
  <style>
    {FONT_CSS}
    #root {{
      position: absolute; inset: 0; overflow: hidden; background: transparent;
      font-family: var(--font-sf); font-synthesis: none; pointer-events: none;
    }}
    /* Phase A: Ivory blueprint / crystal build (20.00 - 25.90s) -> unobstructed center glass cross */
    #a6-top {{
      position: absolute; left: 96px; right: 96px; top: 52px;
      display: flex; align-items: baseline; justify-content: space-between;
      color: var(--ink);
    }}
    .top-brand {{
      display: flex; align-items: baseline; gap: 14px;
    }}
    .top-name {{
      font-size: 40px; font-weight: 900; letter-spacing: -0.018em; color: var(--ink);
    }}
    .top-ver {{
      font-size: 28px; font-weight: 400; letter-spacing: 0.04em; color: var(--emerald-dark);
    }}
    .top-stack {{
      font-size: 28px; font-weight: 400; letter-spacing: 0.06em; color: rgba(11, 18, 16, 0.72);
    }}
    /* Phase B: Dark cosmos left stage (26.25 - 30.00s) beside crystal hex cross on right (x >= 874px) */
    #a6-dark {{
      position: absolute; left: 108px; top: 205px; width: 740px;
      display: flex; flex-direction: column; align-items: flex-start; gap: 22px;
      opacity: 0; visibility: hidden; color: var(--fg);
    }}
    .d-eye {{
      font-size: 28px; font-weight: 400; letter-spacing: 0.14em; color: var(--emerald);
    }}
    .d-hero {{
      font-size: 118px; font-weight: 900; letter-spacing: -0.022em; line-height: 0.96;
      color: var(--fg);
    }}
    .d-tag {{
      font-size: 44px; font-weight: 400; letter-spacing: -0.02em; line-height: 1.14;
      color: rgba(245, 247, 246, 0.94);
    }}
    .chips {{
      display: flex; flex-wrap: nowrap; gap: 14px; margin-top: 6px;
    }}
    .chip {{
      padding: 10px 24px; border-radius: 999px;
      border: 1.5px solid rgba(245, 247, 246, 0.28);
      background: rgba(245, 247, 246, 0.06);
      font-size: 28px; font-weight: 400; letter-spacing: 0.01em; color: var(--fg);
      white-space: nowrap;
    }}
    .d-rule {{
      width: 140px; height: 2px; background: rgba(73, 214, 151, 0.55); margin-top: 4px;
      transform-origin: 0% 50%;
    }}
    .d-guard {{
      font-size: 28px; font-weight: 400; letter-spacing: 0.01em; line-height: 1.38;
      color: rgba(245, 247, 246, 0.78);
    }}
  </style>
  <div id="root" data-composition-id="act6-reveal" data-width="1920" data-height="1080">
    <div id="a6-top">
      <div class="top-brand">
        <span class="top-name">FlakeClinic</span>
        <span class="top-ver">v2.0</span>
      </div>
      <div class="top-stack">Omega · Tirion · SonarQube</div>
    </div>

    <div id="a6-dark">
      <div class="d-eye">v2.0 · OVERNIGHT RELIABILITY LAB</div>
      <div class="d-hero">FlakeClinic</div>
      <div class="d-tag">Flaky tests cured<br/>while you sleep.</div>
      <div class="chips" id="a6-chips">
        <span class="chip">Omega</span>
        <span class="chip">Tirion</span>
        <span class="chip">SonarQube</span>
      </div>
      <div class="d-rule" id="a6-rule"></div>
      <div class="d-guard" id="a6-guard">Isolated sandboxes · No .skip hacks<br/>Human-approved merges</div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({{ paused: true }});
    // Phase A (global 20.00 - 25.90s -> local 0.00 - 5.90s)
    tl.fromTo("#a6-top", {{ opacity: 0, y: -12 }}, {{ opacity: 1, y: 0, duration: 0.42, ease: "expo.out" }}, 0.08);
    tl.to("#a6-top", {{ autoAlpha: 0, duration: 0.34, ease: "power2.in" }}, 5.60);

    // Phase B (global 26.25 - 30.00s -> local 6.25 - 10.00s) — arrives smoothly as eclipse finishes!
    tl.fromTo("#a6-dark", {{ autoAlpha: 0, x: -24 }}, {{ autoAlpha: 1, x: 0, duration: 0.56, ease: "expo.out" }}, 6.28);
    tl.fromTo("#a6-chips", {{ opacity: 0, y: 12 }}, {{ opacity: 1, y: 0, duration: 0.42, ease: "expo.out" }}, 6.56);
    tl.fromTo("#a6-rule", {{ scaleX: 0 }}, {{ scaleX: 1, duration: 0.44, ease: "expo.out" }}, 6.82);
    // Guardrails land right with the 27.12s chime!
    tl.fromTo("#a6-guard", {{ opacity: 0, y: 10 }}, {{ opacity: 1, y: 0, duration: 0.44, ease: "expo.out" }}, 7.05);
    // Subtle living drift to 30.00s so ending never feels frozen
    tl.to("#a6-dark", {{ y: -8, duration: 3.1, ease: "power1.inOut" }}, 6.85);
    window.__timelines["act6-reveal"] = tl;
  </script>
</template>
""",
)


# 8. badge.html (0.00 - 10.00s): ILLUSTRATIVE tag flips polarity at 2.45s (real daylight->dark cut!), OFF at 9.99s
write_comp(
    "badge",
    f"""
<template>
  <style>
    {FONT_CSS}
    #root {{
      position: absolute; inset: 0; overflow: hidden; background: transparent;
      font-family: var(--font-sf); font-synthesis: none; pointer-events: none;
    }}
    .ill-tag {{
      position: absolute; right: 64px; top: 52px;
      font-size: 28px; font-weight: 400; letter-spacing: 0.14em;
      padding: 8px 22px; border-radius: 999px;
      color: var(--ink); border: 1.5px solid rgba(11, 18, 16, 0.28);
      background: rgba(246, 243, 238, 0.80);
    }}
  </style>
  <div id="root" data-composition-id="badge" data-width="1920" data-height="1080">
    <div id="ill-pill" class="ill-tag">ILLUSTRATIVE</div>
  </div>
  <script>
    const tl = gsap.timeline({{ paused: true }});
    // Flip daylight -> obsidian exactly at Clip 1 plunge (2.45s)!
    tl.set("#ill-pill", {{
      color: "rgba(245, 247, 246, 0.86)",
      borderColor: "rgba(245, 247, 246, 0.28)",
      backgroundColor: "rgba(6, 12, 11, 0.72)",
    }}, 2.45);
    // OFF cleanly right before verified Atlassian stat (10.00s)
    tl.set("#ill-pill", {{ autoAlpha: 0 }}, 9.99);
    window.__timelines["badge"] = tl;
  </script>
</template>
""",
)


# 9. captions.html (0.00 - 30.00s): Word-level karaoke captions in SF UI Display Regular (46px, inside title-safe)
groups = TIMINGS["groups"]
cap_divs = []
cap_tw = ['    tl.set("#cg-0", { autoAlpha: 1 }, 0.0);']
for gi, g in enumerate(groups):
    spans = []
    for wi, w in enumerate(g["words"]):
        spans.append(f'<span id="cw-{gi}-{wi}" class="cw">{html.escape(w["text"])}</span>')
    cap_divs.append(f'<div id="cg-{gi}" class="cap-box">{" ".join(spans)}</div>')
    t_start = max(0.0, g["words"][0]["start"] - 0.02)
    t_end = g["words"][-1]["end"] + 0.22
    if gi + 1 < len(groups):
        nxt_start = max(0.0, groups[gi + 1]["words"][0]["start"] - 0.02)
        t_end = min(t_end, nxt_start + 0.008)
    cap_tw.append(f'    tl.set("#cg-{gi}", {{ autoAlpha: 1 }}, {t_start:.3f});')
    for wi, w in enumerate(g["words"]):
        ws = w["start"]
        we = w["end"]
        if gi + 1 < len(groups):
            we = min(we, groups[gi + 1]["words"][0]["start"] - 0.05)
        dur = max(0.03, min(0.05, we - ws - 0.01))
        cap_tw.append(f'    tl.to("#cw-{gi}-{wi}", {{ color: "#49D697", duration: {dur:.3f} }}, {ws:.3f});')
        cap_tw.append(f'    tl.to("#cw-{gi}-{wi}", {{ color: "#F5F7F6", duration: 0.05 }}, {max(ws + dur, we):.3f});')
    cap_tw.append(f'    tl.set("#cg-{gi}", {{ autoAlpha: 0 }}, {t_end:.3f});')

write_comp(
    "captions",
    f"""
<template>
  <style>
    {FONT_CSS}
    #root {{
      position: absolute; inset: 0; overflow: hidden; background: transparent;
      font-family: var(--font-sf); font-synthesis: none; pointer-events: none;
    }}
    .cap-wrap {{
      position: absolute; left: 0; right: 0; bottom: 58px;
      display: flex; justify-content: center;
    }}
    .cap-box {{
      position: absolute; bottom: 0; opacity: 0; visibility: hidden;
      padding: 13px 34px; border-radius: 16px;
      background: rgba(7, 13, 12, 0.86);
      border: 1px solid rgba(245, 247, 246, 0.16);
      font-size: 46px; font-weight: 400; letter-spacing: -0.015em; line-height: 1.18;
      color: var(--fg); white-space: nowrap;
    }}
    .cw {{ display: inline-block; }}
  </style>
  <div id="root" data-composition-id="captions" data-width="1920" data-height="1080">
    <div class="cap-wrap">{"".join(cap_divs)}</div>
  </div>
  <script>
    const tl = gsap.timeline({{ paused: true }});
{chr(10).join(cap_tw)}
    window.__timelines["captions"] = tl;
  </script>
</template>
""",
)


# 10. Root index.html (3 direct <video class="clip"> children — NO timed wrappers!)
index_html = """<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, height=1080" />
    <script src="assets/lib/gsap.min.js"></script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { width: 1920px; height: 1080px; overflow: hidden; background: #030807; font-synthesis: none; }
      #root { position: relative; width: 1920px; height: 1080px; overflow: hidden; }
      .bg-vid {
        position: absolute; left: 0; top: 0; width: 1920px; height: 1080px;
        object-fit: cover; z-index: 1;
      }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="30.000" data-width="1920" data-height="1080">
      <div style="position:absolute;inset:0;background:#030807;z-index:0;"></div>

      <!-- 3 Real Gemini AI Video Clips (conformed 1920x1080 @ 30fps CFR, GOP 15, silent) -->
      <video id="clip-1" class="clip bg-vid" src="assets/clips/clip1.mp4"
             data-start="0.000" data-duration="10.000" data-track-index="1"
             muted playsinline></video>
      <video id="clip-2" class="clip bg-vid" src="assets/clips/clip2.mp4"
             data-start="10.000" data-duration="10.000" data-track-index="1"
             muted playsinline></video>
      <video id="clip-3" class="clip bg-vid" src="assets/clips/clip3.mp4"
             data-start="20.000" data-duration="10.000" data-track-index="1"
             muted playsinline></video>

      <!-- Minimal SF UI Display Typography Layers -->
      <div id="act1-desk" class="clip" data-composition-id="act1-desk" data-composition-src="compositions/act1-desk.html"
           data-start="0.000" data-duration="2.450" data-track-index="2" data-track-kind="graphics"
           data-width="1920" data-height="1080" style="position:absolute;inset:0;z-index:3;"></div>
      <div id="act2-tunnel" class="clip" data-composition-id="act2-tunnel" data-composition-src="compositions/act2-tunnel.html"
           data-start="2.450" data-duration="4.550" data-track-index="2" data-track-kind="graphics"
           data-width="1920" data-height="1080" style="position:absolute;inset:0;z-index:3;"></div>
      <div id="act3-corridor" class="clip" data-composition-id="act3-corridor" data-composition-src="compositions/act3-corridor.html"
           data-start="7.000" data-duration="2.650" data-track-index="2" data-track-kind="graphics"
           data-width="1920" data-height="1080" style="position:absolute;inset:0;z-index:3;"></div>
      <div id="act4-stat" class="clip" data-composition-id="act4-stat" data-composition-src="compositions/act4-stat.html"
           data-start="10.000" data-duration="6.250" data-track-index="2" data-track-kind="graphics"
           data-width="1920" data-height="1080" style="position:absolute;inset:0;z-index:3;"></div>
      <div id="act5-burst" class="clip" data-composition-id="act5-burst" data-composition-src="compositions/act5-burst.html"
           data-start="17.500" data-duration="2.480" data-track-index="2" data-track-kind="graphics"
           data-width="1920" data-height="1080" style="position:absolute;inset:0;z-index:3;"></div>
      <div id="act6-reveal" class="clip" data-composition-id="act6-reveal" data-composition-src="compositions/act6-reveal.html"
           data-start="20.000" data-duration="10.000" data-track-index="2" data-track-kind="graphics"
           data-width="1920" data-height="1080" style="position:absolute;inset:0;z-index:3;"></div>

      <!-- Subtle HyperFrames Registry optical flash right on Clip 2 blackout -> sunlit prism burst (17.50s) -->
      <div id="editorial-flash-overlay" class="clip" data-composition-id="editorial-flash-overlay"
           data-composition-src="compositions/editorial-flash-overlay.html"
           data-start="16.340" data-duration="2.000" data-track-index="4" data-track-kind="graphics"
           data-width="1920" data-height="1080" style="position:absolute;inset:0;z-index:6;pointer-events:none;"></div>

      <div id="badge" class="clip" data-composition-id="badge" data-composition-src="compositions/badge.html"
           data-start="0.000" data-duration="10.000" data-track-index="5" data-track-kind="graphics"
           data-width="1920" data-height="1080" style="position:absolute;inset:0;z-index:7;"></div>

      <div id="captions" class="clip" data-composition-id="captions" data-composition-src="compositions/captions.html"
           data-start="0.000" data-duration="30.000" data-track-index="6" data-track-kind="captions"
           data-width="1920" data-height="1080" style="position:absolute;inset:0;z-index:10;"></div>

      <!-- Verified Master Audio: Brian VO + HeyGen SFX (0-17.5s music-free) + HeyGen bgm_001 drop at 17.50s -->
      <audio id="master-audio" class="clip" src="assets/mix.wav"
             data-start="0" data-duration="30.000" data-volume="1" data-track-index="7"></audio>
    </div>
    <script>
      const mainTl = gsap.timeline({ paused: true });
      mainTl.to({}, { duration: 30.0, ease: "none" }, 0);
      window.__timelines["main"] = mainTl;
    </script>
  </body>
</html>
"""
(PROJ / "index.html").write_text(index_html, encoding="utf-8")
print("WROTE complete ai-30s HyperFrames project cleanly.")
