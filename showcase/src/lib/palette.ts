/**
 * Single JS / Three.js / GLSL mirror of src/styles/tokens.css ("Dusk Wave").
 * Change colors in tokens.css and here together so shaders and CSS never drift.
 */
export const DUSK_WAVE = {
  BG: "#030807",
  BG_DEEP: "#07201c",
  BG_ELEVATED: "#05110f",
  TEAL: "#0f4a42",
  TEAL_BRIGHT: "#2fb5a5",
  EMERALD: "#4fd18b",
  CORAL: "#ff6f59",
  CORAL_SOFT: "#ff9a85",
  FG: "#F4F7F5"
} as const;

export type DuskModuleHue = "emerald" | "teal-bright" | "coral";

export const MODULE_HUE_HEX: Record<DuskModuleHue, string> = {
  emerald: DUSK_WAVE.EMERALD,
  "teal-bright": DUSK_WAVE.TEAL_BRIGHT,
  coral: DUSK_WAVE.CORAL
};

export function hexToRgb01(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return [Number(r.toFixed(4)), Number(g.toFixed(4)), Number(b.toFixed(4))];
}

export const DUSK_WAVE_RGB = {
  BG: hexToRgb01(DUSK_WAVE.BG),
  BG_DEEP: hexToRgb01(DUSK_WAVE.BG_DEEP),
  TEAL: hexToRgb01(DUSK_WAVE.TEAL),
  TEAL_BRIGHT: hexToRgb01(DUSK_WAVE.TEAL_BRIGHT),
  EMERALD: hexToRgb01(DUSK_WAVE.EMERALD),
  CORAL: hexToRgb01(DUSK_WAVE.CORAL),
  CORAL_SOFT: hexToRgb01(DUSK_WAVE.CORAL_SOFT),
  FG: hexToRgb01(DUSK_WAVE.FG)
} as const;
