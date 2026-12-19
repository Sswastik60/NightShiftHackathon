import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, PerformanceMonitor } from "@react-three/drei";
import { EffectComposer, Bloom, ChromaticAberration, Noise, Vignette, SMAA } from "@react-three/postprocessing";
import * as THREE from "three";
import gsap from "gsap";
import { CLINIC_MODULES } from "../content/clinic";
import { CAMERA, PALETTE, QUALITY_PRESETS, TIMING } from "../lib/constants";
import { MODULE_HUE_HEX, type DuskModuleHue } from "../lib/palette";
import { useSceneStore } from "../store/useSceneStore";
import { HeroArtifact } from "./HeroArtifact";
import { WorksStack } from "./WorksStack";
import { ProjectField } from "./ProjectField";
import bgVert from "../shaders/bgField.vert.glsl?raw";
import bgFrag from "../shaders/bgField.frag.glsl?raw";

const HUE_MAP: Record<DuskModuleHue, THREE.Color> = {
  emerald: new THREE.Color(MODULE_HUE_HEX.emerald),
  "teal-bright": new THREE.Color(MODULE_HUE_HEX["teal-bright"]),
  coral: new THREE.Color(MODULE_HUE_HEX.coral)
};

function BackgroundQuad() {
  const matRef = useRef<THREE.ShaderMaterial>(null);
  const pointerSmooth = useRef(new THREE.Vector2(0, 0));
  const keyColorSmooth = useRef(new THREE.Color(PALETTE.EMERALD));
  const { pointer } = useThree();
  const route = useSceneStore((s) => s.route);
  const activeIndex = useSceneStore((s) => s.activeIndex);
  const debug = useSceneStore((s) => s.debug);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uProjectMode: { value: 0 },
      uPointer: { value: new THREE.Vector2(0, 0) },
      uBgColor: { value: new THREE.Color(PALETTE.BG) },
      uBgDeepColor: { value: new THREE.Color(PALETTE.BG_DEEP) },
      uTealColor: { value: new THREE.Color(PALETTE.TEAL) },
      uKeyColor: { value: new THREE.Color(PALETTE.EMERALD) },
      uCoralColor: { value: new THREE.Color(PALETTE.CORAL) },
      uCoralSoftColor: { value: new THREE.Color(PALETTE.CORAL_SOFT) },
      uFgColor: { value: new THREE.Color(PALETTE.FG) },
      uTealHazeIntensity: { value: 0.95 },
      uCoralHazeIntensity: { value: 0.72 },
      uColorIntensity: { value: 1.0 }
    }),
    []
  );

  useFrame((state, delta) => {
    const mat = matRef.current;
    if (!mat) return;
    const dt = Math.min(delta, 0.05);
    pointerSmooth.current.lerp(pointer, 1 - Math.exp(-3 * dt));

    // Smoothly ease scene haze toward active module hue over ~800ms (expo.out feel)
    const modHue: DuskModuleHue =
      route === "hero" ? "emerald" : CLINIC_MODULES[activeIndex]?.hue ?? "emerald";
    const targetColor = HUE_MAP[modHue];
    keyColorSmooth.current.lerp(targetColor, 1 - Math.exp(-3.2 * dt));

    mat.uniforms.uTime.value = state.clock.elapsedTime;
    mat.uniforms.uPointer.value.copy(pointerSmooth.current);
    mat.uniforms.uKeyColor.value.copy(keyColorSmooth.current);
    mat.uniforms.uTealHazeIntensity.value = debug.tealHazeIntensity;
    mat.uniforms.uCoralHazeIntensity.value = debug.coralHazeIntensity;
    mat.uniforms.uColorIntensity.value = debug.colorIntensity;

    const targetMode = route === "project" ? 1 : 0;
    mat.uniforms.uProjectMode.value = THREE.MathUtils.lerp(
      mat.uniforms.uProjectMode.value,
      targetMode,
      1 - Math.exp(-4 * dt)
    );
  });

  return (
    <mesh frustumCulled={false} renderOrder={-10} name="bg-field">
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        ref={matRef}
        vertexShader={bgVert}
        fragmentShader={bgFrag}
        uniforms={uniforms}
        depthWrite={false}
        depthTest={true}
      />
    </mesh>
  );
}

function CameraRig() {
  const { camera } = useThree();
  const route = useSceneStore((s) => s.route);
  const reducedMotion = useSceneStore((s) => s.reducedMotion);
  const lookAtVec = useMemo(() => new THREE.Vector3(...CAMERA.HERO_TARGET), []);
  const hudTimer = useRef(0);
  const frames = useRef(0);
  const fpsAccum = useRef(0);

  useEffect(() => {
    const narrow = window.innerWidth <= 900;
    const pos =
      route === "works"
        ? narrow
          ? [0, 0, 8.6]
          : CAMERA.WORKS_POS
        : route === "project"
          ? narrow
            ? [0, 0, 3.6]
            : CAMERA.PROJECT_POS
          : narrow
            ? [0, 0.3, 9.2]
            : CAMERA.HERO_POS;

    const tgt =
      route === "works"
        ? narrow
          ? [0, 0.15, 0]
          : CAMERA.WORKS_TARGET
        : route === "project"
          ? narrow
            ? [0, 0, 0]
            : CAMERA.PROJECT_TARGET
          : CAMERA.HERO_TARGET;

    const dur =
      reducedMotion
        ? 0.35
        : route === "project"
          ? TIMING.PROJECT_ZOOM_S
          : TIMING.CAMERA_TRANSITION_S;

    gsap.killTweensOf(camera.position);
    gsap.killTweensOf(lookAtVec);

    gsap.to(camera.position, {
      x: pos[0],
      y: pos[1],
      z: pos[2],
      duration: dur,
      ease: "expo.out"
    });
    gsap.to(lookAtVec, {
      x: tgt[0],
      y: tgt[1],
      z: tgt[2],
      duration: dur,
      ease: "expo.out"
    });
  }, [route, camera, lookAtVec, reducedMotion]);

  useFrame((_, delta) => {
    camera.lookAt(lookAtVec);

    frames.current += 1;
    fpsAccum.current += delta;
    hudTimer.current += delta * 1000;

    if (hudTimer.current >= TIMING.HUD_UPDATE_MS) {
      const fps = fpsAccum.current > 0 ? Math.min(120, Math.round(frames.current / fpsAccum.current)) : 60;
      const p = camera.position;
      const q = camera.quaternion;
      useSceneStore.getState().setHudText({
        coords: `${p.x.toFixed(2)} / ${p.y.toFixed(2)} / ${p.z.toFixed(2)}`,
        quat: `${q.x.toFixed(2)} · ${q.y.toFixed(2)} · ${q.z.toFixed(2)} · ${q.w.toFixed(2)}`,
        fps
      });
      hudTimer.current = 0;
      frames.current = 0;
      fpsAccum.current = 0;
    }
  });

  return null;
}

function PostStack() {
  const quality = useSceneStore((s) => s.quality);
  const debug = useSceneStore((s) => s.debug);
  const postEnabled = QUALITY_PRESETS[quality].postEnabled;

  const offset = useMemo(
    () => new THREE.Vector2(debug.chromaticAberration, debug.chromaticAberration * 0.7),
    [debug.chromaticAberration]
  );

  if (!postEnabled) return null;

  return (
    <EffectComposer multisampling={0}>
      <SMAA />
      <Bloom
        mipmapBlur
        luminanceThreshold={0.85}
        intensity={debug.bloomIntensity}
      />
      <ChromaticAberration
        offset={offset}
        radialModulation
        modulationOffset={0.45}
      />
      <Noise opacity={Math.min(debug.grainOpacity, 0.03)} />
      <Vignette eskil={false} offset={0.32} darkness={debug.vignetteDarkness} />
    </EffectComposer>
  );
}

function StudioLights() {
  const keyRef = useRef<THREE.DirectionalLight>(null);
  const rimRef = useRef<THREE.DirectionalLight>(null);
  const fillRef = useRef<THREE.DirectionalLight>(null);
  const keyColor = useRef(new THREE.Color(PALETTE.EMERALD));
  const targetColor = useMemo(() => new THREE.Color(PALETTE.EMERALD), []);
  const fgWhite = useMemo(() => new THREE.Color(PALETTE.FG), []);
  const debug = useSceneStore((s) => s.debug);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const { route, activeIndex } = useSceneStore.getState();
    const modHue: DuskModuleHue =
      route === "hero" ? "emerald" : CLINIC_MODULES[activeIndex]?.hue ?? "emerald";
    const baseHue = route === "hero" ? new THREE.Color(debug.keyLightColor) : HUE_MAP[modHue];
    targetColor.copy(baseHue).lerp(fgWhite, 1 - debug.colorIntensity);
    keyColor.current.lerp(targetColor, 1 - Math.exp(-3.2 * dt));
    if (keyRef.current) {
      keyRef.current.color.copy(keyColor.current);
      keyRef.current.intensity = debug.keyLightIntensity * 0.36;
    }
    if (rimRef.current) {
      rimRef.current.color.set(debug.rimLightColor).lerp(fgWhite, 1 - debug.colorIntensity);
      rimRef.current.intensity = debug.rimLightIntensity * 0.38;
    }
    if (fillRef.current) {
      fillRef.current.color.set(debug.fillLightColor).lerp(fgWhite, 1 - debug.colorIntensity);
      fillRef.current.intensity = debug.fillLightIntensity * 0.32;
    }
  });

  return (
    <>
      <ambientLight intensity={0.18} color={PALETTE.FG} />
      <directionalLight ref={keyRef} position={[-5.5, 3.6, 5]} intensity={2.6} color={PALETTE.EMERALD} />
      <directionalLight ref={rimRef} position={[5.8, 2.2, -4.4]} intensity={2.4} color={PALETTE.CORAL} />
      <directionalLight ref={fillRef} position={[0, -4.5, 3.2]} intensity={0.9} color={PALETTE.TEAL} />
      <directionalLight position={[0, 7, 2]} intensity={1.15} color={PALETTE.FG} />
    </>
  );
}

export function StudioScene() {
  const quality = useSceneStore((s) => s.quality);
  const route = useSceneStore((s) => s.route);
  const debug = useSceneStore((s) => s.debug);
  const setQuality = useSceneStore((s) => s.setQuality);
  const setWebglFailed = useSceneStore((s) => s.setWebglFailed);
  const mountTimeRef = useRef(Date.now());
  const maxDpr = QUALITY_PRESETS[quality].dpr;

  const keyLightHex = useMemo(
    () => `#${new THREE.Color(PALETTE.FG).lerp(new THREE.Color(debug.keyLightColor), debug.colorIntensity).getHexString()}`,
    [debug.keyLightColor, debug.colorIntensity]
  );
  const rimLightHex = useMemo(
    () => `#${new THREE.Color(PALETTE.FG).lerp(new THREE.Color(debug.rimLightColor), debug.colorIntensity).getHexString()}`,
    [debug.rimLightColor, debug.colorIntensity]
  );
  const fillLightHex = useMemo(
    () => `#${new THREE.Color(PALETTE.FG).lerp(new THREE.Color(debug.fillLightColor), debug.colorIntensity).getHexString()}`,
    [debug.fillLightColor, debug.colorIntensity]
  );

  return (
    <div
      className={`canvas-layer ${route === "project" ? "is-behind-scroll" : ""}`}
      aria-hidden="true"
    >
      <Canvas
        dpr={[1, maxDpr]}
        camera={{ fov: CAMERA.FOV, near: CAMERA.NEAR, far: CAMERA.FAR, position: [...CAMERA.HERO_POS] }}
        gl={{
          antialias: true,
          powerPreference: "high-performance",
          alpha: false,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08
        }}
        onCreated={({ gl }) => {
          gl.setPixelRatio(Math.min(window.devicePixelRatio, maxDpr));
          const dom = gl.domElement;
          const handleLost = (e: Event) => {
            e.preventDefault();
            setWebglFailed(true);
          };
          dom.addEventListener("webglcontextlost", handleLost, { once: true });
        }}
      >
        <color attach="background" args={[PALETTE.BG]} />

        <PerformanceMonitor
          onDecline={() => {
            // Warm-up guard: never downgrade during initial 4s shader compile / asset load
            if (Date.now() - mountTimeRef.current < 4000) return;
            const q = useSceneStore.getState().quality;
            if (q === "high") setQuality("balanced");
          }}
        />

        {/* Dusk Wave Lightformers: tall emerald key left, warm coral sunset rim right/behind, white overhead softbox, dim teal fill low */}
        <Environment
          resolution={512}
          frames={1}
          key={`${keyLightHex}-${rimLightHex}-${fillLightHex}-${debug.keyLightIntensity}-${debug.rimLightIntensity}-${debug.fillLightIntensity}`}
        >
          <Lightformer form="rect" intensity={debug.keyLightIntensity} position={[-6.5, 1.0, 3.8]} rotation={[0, Math.PI / 2.5, 0]} scale={[2.0, 14.5, 1]} color={keyLightHex} />
          <Lightformer form="rect" intensity={debug.rimLightIntensity} position={[6.2, 1.8, -4.5]} rotation={[0, -Math.PI / 1.35, 0]} scale={[1.6, 12.5, 1]} color={rimLightHex} />
          <Lightformer form="rect" intensity={4.5} position={[0, 6.6, 2.8]} rotation={[Math.PI / 2.4, 0, 0.14]} scale={[8.2, 1.5, 1]} color={PALETTE.FG} />
          <Lightformer form="rect" intensity={debug.fillLightIntensity * 1.45} position={[0, -5.2, 3.2]} rotation={[-Math.PI / 2.1, 0, 0]} scale={[14, 3.4, 1]} color={fillLightHex} />
        </Environment>

        <StudioLights />

        <BackgroundQuad />
        <CameraRig />
        <ProjectField />
        <HeroArtifact />
        <WorksStack />
        <PostStack />
      </Canvas>
    </div>
  );
}
