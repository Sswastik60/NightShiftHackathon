import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { CLINIC_MODULES, type ClinicModule } from "../content/clinic";
import { PALETTE, STACK } from "../lib/constants";
import { MODULE_HUE_HEX } from "../lib/palette";
import { createModuleTexture } from "../lib/textures";
import { audio } from "../lib/audio";
import { pushRouteUrl } from "../lib/router";
import { useSceneStore } from "../store/useSceneStore";
import cardVert from "../shaders/cardEdge.vert.glsl?raw";
import cardFrag from "../shaders/cardEdge.frag.glsl?raw";

interface CardProps {
  mod: ClinicModule;
  index: number;
  geometry: THREE.PlaneGeometry;
  texture: THREE.CanvasTexture;
}

function GlassCard({ mod, index, geometry, texture }: CardProps) {
  const meshRef = useRef<THREE.Group>(null);
  const matRef = useRef<THREE.ShaderMaterial>(null);
  const hoverTarget = useRef(0);
  const glassMatRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const pointerLocal = useRef({ x: 0, y: 0 });
  const cardTransmission = useSceneStore((s) => s.debug.cardTransmission);

  const hueHex = MODULE_HUE_HEX[mod.hue];

  const uniforms = useMemo(
    () => ({
      uMap: { value: texture },
      uFocus: { value: index === 0 ? 1 : 0 },
      uHover: { value: 0 },
      uTime: { value: 0 },
      uCardHue: { value: new THREE.Color(hueHex) },
      uTealBright: { value: new THREE.Color(PALETTE.TEAL_BRIGHT) },
      uEmerald: { value: new THREE.Color(PALETTE.EMERALD) },
      uCoral: { value: new THREE.Color(PALETTE.CORAL) },
      uFgColor: { value: new THREE.Color(PALETTE.FG) },
      uColorIntensity: { value: 1.0 }
    }),
    [texture, index, hueHex]
  );

  useFrame((state, delta) => {
    const mesh = meshRef.current;
    const mat = matRef.current;
    if (!mesh || !mat) return;

    const dt = Math.min(delta, 0.05);
    const { route, activeIndex, scrollProgress, footerVisible, reducedMotion } = useSceneStore.getState();

    // Smooth continuous index locked directly to Lenis scroll progress
    const continuousIdx =
      route === "works"
        ? THREE.MathUtils.clamp(scrollProgress, 0, 1) * (CLINIC_MODULES.length - 1)
        : activeIndex;

    const offset = index - continuousIdx;
    const dist = Math.abs(offset);
    const focus = THREE.MathUtils.clamp(1 - dist * 0.55, 0, 1);

    const isSelectedProject = route === "project" && index === activeIndex;
    const visible = (route === "works" && !footerVisible) || isSelectedProject;
    mesh.visible = visible;
    if (!visible) return;

    // Position along tilted vertical glass arc (centered on narrow mobile viewports)
    const isNarrow = window.innerWidth <= 900;
    const baseX = isNarrow ? 0 : STACK.BASE_X;
    const targetX = isSelectedProject
      ? isNarrow
        ? 0
        : -0.8
      : baseX + Math.abs(offset) * (isNarrow ? 0.05 : 0.18) + Math.sin(offset * 0.5) * (isNarrow ? 0.04 : 0.15);
    const targetY = isSelectedProject ? 0 : -offset * STACK.SPACING_Y + (isNarrow ? 0.85 : 0);
    const targetZ = isSelectedProject
      ? 0.45
      : (isNarrow ? -1.4 : 0) - Math.pow(Math.min(dist, 4), 1.35) * STACK.ARC_DEPTH;

    const lerpRate = 1 - Math.exp(-16 * dt);
    mesh.position.x = THREE.MathUtils.lerp(mesh.position.x, targetX, lerpRate);
    mesh.position.y = THREE.MathUtils.lerp(mesh.position.y, targetY, lerpRate);
    mesh.position.z = THREE.MathUtils.lerp(mesh.position.z, targetZ, lerpRate);

    const hover = THREE.MathUtils.lerp(mat.uniforms.uHover.value, hoverTarget.current, 1 - Math.exp(-10 * dt));
    mat.uniforms.uHover.value = hover;
    mat.uniforms.uFocus.value = THREE.MathUtils.lerp(
      mat.uniforms.uFocus.value,
      isSelectedProject ? 1 : focus,
      lerpRate
    );
    mat.uniforms.uTime.value = state.clock.elapsedTime;
    mat.uniforms.uColorIntensity.value = useSceneStore.getState().debug.colorIntensity;

    const targetRotX = isSelectedProject
      ? 0
      : offset * STACK.TILT_X_PER_STEP + (reducedMotion ? 0 : -pointerLocal.current.y * STACK.PARALLAX_RAD * hover);
    const targetRotY = isSelectedProject
      ? 0
      : STACK.BASE_ROT_Y + (reducedMotion ? 0 : pointerLocal.current.x * STACK.PARALLAX_RAD * hover);
    const targetRotZ = isSelectedProject ? 0 : offset * STACK.TILT_Z_PER_STEP;

    mesh.rotation.x = THREE.MathUtils.lerp(mesh.rotation.x, targetRotX, lerpRate);
    mesh.rotation.y = THREE.MathUtils.lerp(mesh.rotation.y, targetRotY, lerpRate);
    mesh.rotation.z = THREE.MathUtils.lerp(mesh.rotation.z, targetRotZ, lerpRate);

    const baseScale = isSelectedProject
      ? 1.5
      : THREE.MathUtils.lerp(STACK.INACTIVE_SCALE, STACK.ACTIVE_SCALE, focus) + hover * 0.04;
    const nextScale = THREE.MathUtils.lerp(mesh.scale.x, baseScale, lerpRate);
    mesh.scale.setScalar(nextScale);
  });

  return (
    <group
      ref={meshRef}
      name={`card-${mod.slug}`}
      onPointerOver={(e) => {
        if (useSceneStore.getState().route !== "works") return;
        e.stopPropagation();
        hoverTarget.current = 1;
        useSceneStore.getState().setHoveredIndex(index);
        document.body.style.cursor = "none";
        audio.blip(580 + index * 24, 0.045);
      }}
      onPointerMove={(e) => {
        if (e.uv) {
          pointerLocal.current.x = (e.uv.x - 0.5) * 2;
          pointerLocal.current.y = (e.uv.y - 0.5) * 2;
        }
      }}
      onPointerOut={() => {
        hoverTarget.current = 0;
        pointerLocal.current.x = 0;
        pointerLocal.current.y = 0;
        if (useSceneStore.getState().hoveredIndex === index) {
          useSceneStore.getState().setHoveredIndex(null);
        }
        document.body.style.cursor = "";
      }}
      onClick={(e) => {
        if (useSceneStore.getState().route !== "works") return;
        e.stopPropagation();
        document.body.style.cursor = "";
        audio.whoosh();
        useSceneStore.getState().setActiveIndex(index);
        useSceneStore.getState().setHoveredIndex(null);
        useSceneStore.getState().setRoute("project", mod.slug);
        pushRouteUrl("project", mod.slug);
      }}
    >
      {/* Smoked teal-black glass backing plate (keeps deep wave interior + crisp speculars) */}
      <mesh geometry={geometry} position={[0, 0, -0.025]} scale={[1.01, 1.01, 1]}>
        <meshPhysicalMaterial
          ref={glassMatRef}
          color={PALETTE.BG_DEEP}
          metalness={0.22}
          ior={1.5}
          reflectivity={1}
          roughness={0.04}
          iridescence={0.85}
          iridescenceIOR={1.3}
          iridescenceThicknessRange={[200, 680]}
          clearcoat={1}
          clearcoatRoughness={0.04}
          transparent
          opacity={Math.min(0.48, cardTransmission * 0.44)}
          depthWrite={false}
        />
      </mesh>
      <mesh geometry={geometry}>
        <shaderMaterial
          ref={matRef}
          vertexShader={cardVert}
          fragmentShader={cardFrag}
          uniforms={uniforms}
          transparent
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

export function WorksStack() {
  const geometry = useMemo(() => new THREE.PlaneGeometry(STACK.CARD_WIDTH, STACK.CARD_HEIGHT, 1, 1), []);
  const textures = useMemo(() => CLINIC_MODULES.map((m) => createModuleTexture(m)), []);

  useEffect(() => {
    return () => {
      geometry.dispose();
      textures.forEach((t) => t.dispose());
    };
  }, [geometry, textures]);

  return (
    <group name="works-stack">
      {CLINIC_MODULES.map((mod, idx) => (
        <GlassCard
          key={mod.slug}
          mod={mod}
          index={idx}
          geometry={geometry}
          texture={textures[idx]}
        />
      ))}
    </group>
  );
}
