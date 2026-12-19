import { create } from "zustand";
import { HERO_MATERIAL, PALETTE, POST_DEFAULTS, QUALITY_PRESETS } from "../lib/constants";
import type { DuskModuleHue } from "../lib/palette";

export type AppRoute = "loading" | "hero" | "works" | "project";
export type QualityTier = keyof typeof QUALITY_PRESETS;
export type ModuleHue = DuskModuleHue;

export interface DebugSettings {
  bloomIntensity: number;
  chromaticAberration: number;
  grainOpacity: number;
  vignetteDarkness: number;
  glitchAmount: number;
  transmission: boolean;
  // Hero wave glass parameters
  glassIor: number;
  glassThickness: number;
  glassRoughness: number;
  glassChromaticAberration: number;
  glassClearcoat: number;
  glassSamples: number;
  glassResolution: number;
  glassAttenuationColor: string;
  glassAttenuationDistance: number;
  cardTransmission: number;
  // Dusk Wave light & haze controls
  colorIntensity: number;
  keyLightColor: string;
  keyLightIntensity: number;
  rimLightColor: string;
  rimLightIntensity: number;
  fillLightColor: string;
  fillLightIntensity: number;
  tealHazeIntensity: number;
  coralHazeIntensity: number;
  iridescenceThicknessMin: number;
  iridescenceThicknessMax: number;
  particleCount: number;
}

interface SceneState {
  route: AppRoute;
  activeIndex: number;
  hoveredIndex: number | null;
  activeSlug: string | null;
  scrollProgress: number;
  footerVisible: boolean;
  soundEnabled: boolean;
  soundChoiceMade: boolean;
  quality: QualityTier;
  reducedMotion: boolean;
  webglFailed: boolean;
  hudText: { coords: string; quat: string; fps: number };
  debug: DebugSettings;

  setRoute: (route: AppRoute, slug?: string | null) => void;
  setActiveIndex: (idx: number) => void;
  setHoveredIndex: (idx: number | null) => void;
  setScrollProgress: (p: number) => void;
  setFooterVisible: (v: boolean) => void;
  setSoundEnabled: (on: boolean) => void;
  setQuality: (q: QualityTier) => void;
  setReducedMotion: (v: boolean) => void;
  setWebglFailed: (v: boolean) => void;
  setHudText: (hud: Partial<SceneState["hudText"]>) => void;
  setDebug: (patch: Partial<DebugSettings>) => void;
}

const storedSound = typeof window !== "undefined" ? localStorage.getItem("fc2_sound") : null;

export const useSceneStore = create<SceneState>((set) => ({
  route: "loading",
  activeIndex: 0,
  hoveredIndex: null,
  activeSlug: null,
  scrollProgress: 0,
  footerVisible: false,
  soundEnabled: storedSound === "1",
  soundChoiceMade: storedSound !== null,
  quality: "high",
  reducedMotion: false,
  webglFailed: false,
  hudText: { coords: "0.00 / 0.25 / 7.60", quat: "0.00 · 0.00 · 0.00 · 1.00", fps: 60 },
  debug: {
    bloomIntensity: POST_DEFAULTS.bloomIntensity,
    chromaticAberration: POST_DEFAULTS.chromaticAberration,
    grainOpacity: POST_DEFAULTS.grainOpacity,
    vignetteDarkness: POST_DEFAULTS.vignetteDarkness,
    glitchAmount: POST_DEFAULTS.glitchAmount,
    transmission: true,
    glassIor: HERO_MATERIAL.IOR,
    glassThickness: HERO_MATERIAL.THICKNESS,
    glassRoughness: HERO_MATERIAL.ROUGHNESS,
    glassChromaticAberration: HERO_MATERIAL.CHROMATIC_ABERRATION,
    glassClearcoat: HERO_MATERIAL.CLEARCOAT,
    glassSamples: HERO_MATERIAL.SAMPLES,
    glassResolution: HERO_MATERIAL.RESOLUTION,
    glassAttenuationColor: PALETTE.TEAL_BRIGHT,
    glassAttenuationDistance: HERO_MATERIAL.ATTENUATION_DISTANCE,
    cardTransmission: 0.9,
    colorIntensity: 1.0,
    keyLightColor: PALETTE.EMERALD,
    keyLightIntensity: 7.4,
    rimLightColor: PALETTE.CORAL,
    rimLightIntensity: 6.4,
    fillLightColor: PALETTE.TEAL,
    fillLightIntensity: 2.8,
    tealHazeIntensity: 0.95,
    coralHazeIntensity: 0.72,
    iridescenceThicknessMin: HERO_MATERIAL.IRIDESCENCE_MIN,
    iridescenceThicknessMax: HERO_MATERIAL.IRIDESCENCE_MAX,
    particleCount: 460
  },

  setRoute: (route, slug = null) => set({ route, activeSlug: slug }),
  setActiveIndex: (activeIndex) => set({ activeIndex }),
  setHoveredIndex: (hoveredIndex) => set({ hoveredIndex }),
  setScrollProgress: (scrollProgress) => set({ scrollProgress }),
  setFooterVisible: (footerVisible) => set({ footerVisible }),
  setSoundEnabled: (soundEnabled) => {
    if (typeof window !== "undefined") {
      localStorage.setItem("fc2_sound", soundEnabled ? "1" : "0");
    }
    set({ soundEnabled, soundChoiceMade: true });
  },
  setQuality: (quality) =>
    set((s) => ({
      quality,
      debug: {
        ...s.debug,
        bloomIntensity: QUALITY_PRESETS[quality].bloomIntensity,
        chromaticAberration: QUALITY_PRESETS[quality].caOffset,
        grainOpacity: QUALITY_PRESETS[quality].grainOpacity,
        vignetteDarkness: QUALITY_PRESETS[quality].vignetteDarkness,
        transmission: QUALITY_PRESETS[quality].useTransmission
      }
    })),
  setReducedMotion: (reducedMotion) => set({ reducedMotion }),
  setWebglFailed: (webglFailed) => set({ webglFailed }),
  setHudText: (hud) => set((s) => ({ hudText: { ...s.hudText, ...hud } })),
  setDebug: (patch) => set((s) => ({ debug: { ...s.debug, ...patch } }))
}));
