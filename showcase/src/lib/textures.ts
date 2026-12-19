import * as THREE from "three";
import type { ClinicModule } from "../content/clinic";
import { DUSK_WAVE, MODULE_HUE_HEX } from "./palette";

const TEAL = DUSK_WAVE.TEAL;
const TEAL_BRIGHT = DUSK_WAVE.TEAL_BRIGHT;
const EMERALD = DUSK_WAVE.EMERALD;
const CORAL = DUSK_WAVE.CORAL;
const CORAL_SOFT = DUSK_WAVE.CORAL_SOFT;
const FG = DUSK_WAVE.FG;

function rgba(hex: string, a: number): string {
  const c = hex.replace("#", "");
  const r = parseInt(c.slice(0, 2), 16);
  const g = parseInt(c.slice(2, 4), 16);
  const b = parseInt(c.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}

/**
 * Generates Dusk Wave artwork inside each glass card using ONLY
 * emerald (#4fd18b), teal (#0f4a42 / #2fb5a5), coral (#ff6f59 / #ff9a85), and off-white (#F4F7F5) linework.
 * Semantics: pass/live = emerald/teal-bright, flaky/failing/blocked = coral, neutral/idle = faint off-white.
 */
export function createModuleTexture(mod: ClinicModule): THREE.CanvasTexture {
  const w = 512;
  const h = 640;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  const primary = MODULE_HUE_HEX[mod.hue];
  const secondary = mod.hue === "coral" ? TEAL_BRIGHT : mod.hue === "teal-bright" ? EMERALD : TEAL;

  // Near-black teal optical ground with soft internal wave glow
  ctx.fillStyle = "#040d0b";
  ctx.fillRect(0, 0, w, h);

  const glow = ctx.createRadialGradient(w * 0.5, h * 0.42, 16, w * 0.5, h * 0.42, w * 0.64);
  glow.addColorStop(0, rgba(primary, 0.28));
  glow.addColorStop(0.55, rgba(secondary, 0.14));
  glow.addColorStop(1, "rgba(3,8,7,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Subtle architectural grid
  ctx.strokeStyle = rgba(FG, 0.055);
  ctx.lineWidth = 1;
  for (let x = 32; x < w; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 32; y < h; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Bespoke diagram per module
  const cx = w * 0.5;
  const cy = h * 0.44;
  ctx.save();
  if (mod.slug === "chaos-scout") {
    for (let i = 0; i < 24; i++) {
      const bx = 66 + i * 16;
      const env = Math.sin((i / 23) * Math.PI);
      const flaky = i === 6 || i === 11 || i === 17;
      const bh = 32 + env * 145;
      ctx.fillStyle = flaky ? rgba(CORAL, 0.94) : i % 2 === 0 ? rgba(EMERALD, 0.9) : rgba(TEAL_BRIGHT, 0.8);
      ctx.fillRect(bx, flaky ? cy : cy - bh * 0.62, 9, flaky ? bh * 0.52 : bh * 0.62);
    }
    ctx.strokeStyle = rgba(FG, 0.22);
    ctx.beginPath();
    ctx.moveTo(54, cy);
    ctx.lineTo(w - 54, cy);
    ctx.stroke();
  } else if (mod.slug === "diagnostician") {
    const colors = [CORAL_SOFT, EMERALD, TEAL_BRIGHT];
    for (let b = 0; b < 3; b++) {
      ctx.beginPath();
      for (let x = 36; x <= w - 36; x += 4) {
        const t = (x - 36) / (w - 72);
        const y = cy + Math.sin(t * Math.PI * (3 + b) + b) * (46 + b * 24) * Math.sin(t * Math.PI);
        if (x === 36) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = rgba(colors[b], 0.9 - b * 0.14);
      ctx.lineWidth = b === 0 ? 3.5 : 2;
      ctx.stroke();
    }
    // Suspect failure marker dot
    ctx.fillStyle = CORAL;
    ctx.beginPath();
    ctx.arc(cx + 38, cy - 34, 7, 0, Math.PI * 2);
    ctx.fill();
  } else if (mod.slug === "surgeon") {
    ctx.strokeStyle = rgba(FG, 0.24);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(52, cy + 56);
    ctx.lineTo(w - 52, cy + 56);
    ctx.stroke();
    ctx.strokeStyle = TEAL_BRIGHT;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(52, cy + 56);
    ctx.lineTo(132, cy + 56);
    ctx.bezierCurveTo(180, cy + 56, 175, cy - 58, 224, cy - 58);
    ctx.lineTo(310, cy - 58);
    ctx.bezierCurveTo(356, cy - 58, 356, cy + 56, 404, cy + 56);
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 3 === 1 ? rgba(CORAL, 0.9) : rgba(EMERALD, 0.9);
      ctx.fillRect(190 + i * 24, cy + (i % 3 === 1 ? -38 : -80), 16, 6);
    }
  } else if (mod.slug === "dual-verifier") {
    const r = 114;
    for (let i = 0; i < 50; i++) {
      const a = (i / 50) * Math.PI * 2 - Math.PI / 2;
      ctx.strokeStyle = i < 42 ? (i % 2 === 0 ? EMERALD : TEAL_BRIGHT) : rgba(FG, 0.16);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (r - 16), cy + Math.sin(a) * (r - 16));
      ctx.lineTo(cx + Math.cos(a) * (r + 6), cy + Math.sin(a) * (r + 6));
      ctx.stroke();
    }
    ctx.fillStyle = FG;
    ctx.font = '500 42px "JetBrains Mono Variable", monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("50/50", cx, cy);
    ctx.textAlign = "left";
  } else if (mod.slug === "morning-officer") {
    ctx.strokeStyle = rgba(FG, 0.14);
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(cx, cy + 44, 118, Math.PI, Math.PI * 2);
    ctx.stroke();
    const arc = ctx.createLinearGradient(cx - 118, 0, cx + 118, 0);
    arc.addColorStop(0, TEAL_BRIGHT);
    arc.addColorStop(0.55, EMERALD);
    arc.addColorStop(1, CORAL);
    ctx.strokeStyle = arc;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(cx, cy + 44, 118, Math.PI, Math.PI * 1.82);
    ctx.stroke();
    ctx.fillStyle = FG;
    ctx.font = '500 46px "Inter Tight Variable", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText("READY", cx, cy + 16);
    ctx.textAlign = "left";
  } else if (mod.slug === "omega-recovery") {
    const pts = [
      [110, cy + 40],
      [196, cy - 42],
      [284, cy + 10],
      [376, cy - 58],
      [414, cy + 28]
    ];
    ctx.strokeStyle = rgba(TEAL_BRIGHT, 0.8);
    ctx.lineWidth = 3;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.stroke();
    pts.forEach(([x, y], i) => {
      ctx.fillStyle = i === 2 ? CORAL : i === 4 ? EMERALD : TEAL_BRIGHT;
      ctx.beginPath();
      ctx.arc(x, y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = rgba(FG, 0.28);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, 19, 0, Math.PI * 2);
      ctx.stroke();
    });
  } else if (mod.slug === "sonar-gate") {
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 5; col++) {
        const px = 128 + col * 54;
        const py = cy - 110 + row * 54;
        ctx.fillStyle = (row + col) % 3 === 0 ? rgba(EMERALD, 0.82) : row === 2 && col === 3 ? rgba(CORAL, 0.72) : rgba(TEAL, 0.65);
        ctx.strokeStyle = rgba(FG, 0.16);
        ctx.fillRect(px, py, 38, 38);
        ctx.strokeRect(px, py, 38, 38);
      }
    }
  } else {
    for (let i = 0; i < 3; i++) {
      const s = 148 - i * 38;
      ctx.strokeStyle = i === 0 ? rgba(CORAL, 0.88) : i === 1 ? rgba(EMERALD, 0.8) : rgba(TEAL_BRIGHT, 0.9);
      ctx.lineWidth = 2.5;
      ctx.strokeRect(cx - s / 2, cy - s / 2, s, s);
    }
    ctx.fillStyle = FG;
    ctx.font = '500 16px "JetBrains Mono Variable", monospace';
    ctx.textAlign = "center";
    ctx.fillText("DOCKER · ISOLATED", cx, cy + 5);
    ctx.textAlign = "left";
  }
  ctx.restore();

  // Corner index & status plate
  ctx.fillStyle = rgba(FG, 0.62);
  ctx.font = '500 16px "JetBrains Mono Variable", monospace';
  ctx.fillText(`${mod.index} / ${mod.status}`, 34, 52);

  ctx.fillStyle = "rgba(3, 8, 7, 0.84)";
  ctx.fillRect(0, h - 134, w, 134);
  ctx.strokeStyle = rgba(primary, 0.36);
  ctx.beginPath();
  ctx.moveTo(0, h - 134);
  ctx.lineTo(w, h - 134);
  ctx.stroke();

  ctx.fillStyle = FG;
  ctx.font = '500 36px "Inter Tight Variable", sans-serif';
  ctx.fillText(mod.title, 34, h - 72);

  ctx.fillStyle = rgba(primary, 0.92);
  ctx.font = '500 14px "JetBrains Mono Variable", monospace';
  ctx.fillText(`${mod.category} · ${mod.metric.toUpperCase()}`, 34, h - 34);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}
