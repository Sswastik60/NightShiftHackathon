import { DUSK_WAVE } from "./palette";

export const CAMERA = {
  FOV: 38,
  NEAR: 0.1,
  FAR: 120,
  HERO_POS: [0, 0.25, 7.6] as const,
  HERO_TARGET: [0, 0, 0] as const,
  WORKS_POS: [0.4, 0, 7.2] as const,
  WORKS_TARGET: [-0.8, 0, 0] as const,
  PROJECT_POS: [-0.8, 0, 3.05] as const,
  PROJECT_TARGET: [-0.8, 0, 0] as const
} as const;

export const HERO_MATERIAL = {
  IOR: 1.5,
  THICKNESS: 1.15,
  ROUGHNESS: 0.025,
  CHROMATIC_ABERRATION: 0.06,
  CLEARCOAT: 1.0,
  SAMPLES: 8,
  RESOLUTION: 1024,
  ATTENUATION_DISTANCE: 3.45,
  IRIDESCENCE_MIN: 200,
  IRIDESCENCE_MAX: 700
} as const;

export const STACK = {
  CARD_WIDTH: 2.35,
  CARD_HEIGHT: 2.95,
  CARD_RADIUS: 0.16,
  SPACING_Y: 3.15,
  ARC_DEPTH: 1.35,
  BASE_X: -1.45,
  BASE_ROT_Y: 0.32,
  TILT_X_PER_STEP: -0.22,
  TILT_Z_PER_STEP: -0.055,
  ACTIVE_SCALE: 1.06,
  INACTIVE_SCALE: 0.84,
  PARALLAX_RAD: 0.14
} as const;

export const TIMING = {
  LOADER_MIN_MS: 850,
  CAMERA_TRANSITION_S: 1.15,
  PROJECT_ZOOM_S: 0.92,
  THEME_WIPE_S: 0.95,
  GLITCH_REVEAL_S: 1.35,
  HUD_UPDATE_MS: 90
} as const;

export const PALETTE = DUSK_WAVE;

export const QUALITY_PRESETS = {
  high: {
    dpr: 2,
    particles: 460,
    bloomIntensity: 0.64,
    grainOpacity: 0.012,
    caOffset: 0.0005,
    vignetteDarkness: 0.44,
    useTransmission: true,
    postEnabled: true
  },
  balanced: {
    dpr: 1.5,
    particles: 280,
    bloomIntensity: 0.5,
    grainOpacity: 0.01,
    caOffset: 0.0003,
    vignetteDarkness: 0.38,
    useTransmission: true,
    postEnabled: true
  },
  low: {
    dpr: 1,
    particles: 120,
    bloomIntensity: 0,
    grainOpacity: 0,
    caOffset: 0,
    vignetteDarkness: 0,
    useTransmission: false,
    postEnabled: false
  }
} as const;

export const POST_DEFAULTS = {
  bloomIntensity: 0.64,
  bloomThreshold: 0.85,
  chromaticAberration: 0.0005,
  grainOpacity: 0.012,
  vignetteDarkness: 0.44,
  glitchAmount: 0
} as const;
