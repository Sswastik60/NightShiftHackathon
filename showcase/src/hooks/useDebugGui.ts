import { useEffect } from "react";
import { useSceneStore } from "../store/useSceneStore";

/**
 * Hidden developer tuning panel toggled only when URL contains `?debug`.
 * Exposes Dusk Wave light colors/intensities, teal/coral haze, glass tint/attenuation,
 * iridescence range, bloom, particles, and global color saturation.
 */
export function useDebugGui() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (!params.has("debug")) return;

    let disposed = false;
    let guiInstance: { destroy: () => void } | null = null;

    void import("lil-gui").then(({ default: GUI }) => {
      if (disposed) return;
      const state = useSceneStore.getState();
      const model = { ...state.debug };
      const gui = new GUI({ title: "Dusk Wave Debug" });
      guiInstance = gui;

      const sync = () => useSceneStore.getState().setDebug({ ...model });

      const color = gui.addFolder("Dusk Wave Lights & Haze");
      color.add(model, "colorIntensity", 0, 1.3, 0.02).name("Color Intensity").onChange(sync);
      color.addColor(model, "keyLightColor").name("Key (Emerald)").onChange(sync);
      color.add(model, "keyLightIntensity", 0, 12, 0.2).name("Key Intensity").onChange(sync);
      color.addColor(model, "rimLightColor").name("Rim (Coral)").onChange(sync);
      color.add(model, "rimLightIntensity", 0, 12, 0.2).name("Rim Intensity").onChange(sync);
      color.addColor(model, "fillLightColor").name("Fill (Teal)").onChange(sync);
      color.add(model, "fillLightIntensity", 0, 6, 0.1).name("Fill Intensity").onChange(sync);
      color.add(model, "tealHazeIntensity", 0, 1.8, 0.04).name("Teal Haze").onChange(sync);
      color.add(model, "coralHazeIntensity", 0, 1.8, 0.04).name("Coral Haze").onChange(sync);
      color.add(model, "particleCount", 60, 900, 20).name("Particles").onChange(sync);
      color.open();

      const glass = gui.addFolder("Wave Glass");
      glass.add(model, "transmission").name("Transmission").onChange(sync);
      glass.addColor(model, "glassAttenuationColor").name("Tint / Attenuation").onChange(sync);
      glass.add(model, "glassAttenuationDistance", 0.4, 8.0, 0.05).name("Atten. Distance").onChange(sync);
      glass.add(model, "glassIor", 1.1, 2.0, 0.01).name("IOR").onChange(sync);
      glass.add(model, "glassThickness", 0.1, 2.5, 0.05).name("Thickness").onChange(sync);
      glass.add(model, "glassRoughness", 0, 0.25, 0.005).name("Roughness").onChange(sync);
      glass.add(model, "glassChromaticAberration", 0, 0.12, 0.005).name("Dispersion CA").onChange(sync);
      glass.add(model, "glassClearcoat", 0, 1, 0.02).name("Clearcoat").onChange(sync);
      glass.add(model, "iridescenceThicknessMin", 50, 500, 10).name("Iridescence Min").onChange(sync);
      glass.add(model, "iridescenceThicknessMax", 250, 900, 10).name("Iridescence Max").onChange(sync);
      glass.add(model, "glassSamples", 4, 12, 1).name("Samples").onChange(sync);
      glass.add(model, "glassResolution", [256, 512, 1024, 2048]).name("Resolution").onChange(sync);
      glass.add(model, "cardTransmission", 0, 1, 0.02).name("Card Glass").onChange(sync);

      const post = gui.addFolder("Post-Processing");
      post.add(model, "bloomIntensity", 0, 1.1, 0.02).name("Bloom").onChange(sync);
      post.add(model, "chromaticAberration", 0, 0.002, 0.0001).name("Edge CA").onChange(sync);
      post.add(model, "grainOpacity", 0, 0.04, 0.002).name("Film Grain").onChange(sync);
      post.add(model, "vignetteDarkness", 0, 0.85, 0.02).name("Vignette").onChange(sync);
    });

    return () => {
      disposed = true;
      guiInstance?.destroy();
    };
  }, []);
}
