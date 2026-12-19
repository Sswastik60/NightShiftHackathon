import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, MeshTransmissionMaterial } from "@react-three/drei";
import * as THREE from "three";
import gsap from "gsap";
import { PALETTE, QUALITY_PRESETS } from "../lib/constants";
import { useSceneStore } from "../store/useSceneStore";
import heroVert from "../shaders/glassHero.vert.glsl?raw";
import heroFrag from "../shaders/glassHero.frag.glsl?raw";

const SOFT_BEAM_VERT = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const SOFT_BEAM_FRAG = `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    float x = (vUv.x - 0.5) * 2.0;
    float y = (vUv.y - 0.5) * 2.0;
    float core = exp(-x * x * 10.5);
    float tail = exp(-y * y * 2.4);
    float a = core * tail * uOpacity;
    gl_FragColor = vec4(uColor * a, a);
  }
`;
const BACKLIT_GLOW_FRAG = `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    float d = length(vUv - 0.5) * 2.0;
    float a = exp(-d * d * 3.8) * uOpacity;
    gl_FragColor = vec4(uColor * a, a);
  }
`;
const HORIZON_LINE_FRAG = `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    float x = (vUv.x - 0.5) * 2.0;
    float y = (vUv.y - 0.5) * 2.0;
    float line = exp(-y * y * 14.0) * exp(-x * x * 2.8);
    float a = line * uOpacity;
    gl_FragColor = vec4(uColor * a, a);
  }
`;
const FLOOR_REFLECT_FRAG = `
  uniform vec3 uTeal;
  uniform vec3 uCoral;
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float radial = exp(-dot(p * vec2(1.0, 1.15), p * vec2(1.0, 1.15)) * 2.6);
    float band = smoothstep(-0.65, 0.85, p.y);
    vec3 col = mix(uTeal, uCoral, band * 0.32);
    float a = radial * uOpacity;
    gl_FragColor = vec4(col * a, a);
  }
`;

function buildCrossGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  const arm = 0.34;
  const len = 1.02;
  s.moveTo(-arm, len);
  s.lineTo(arm, len);
  s.lineTo(arm, arm);
  s.lineTo(len, arm);
  s.lineTo(len, -arm);
  s.lineTo(arm, -arm);
  s.lineTo(arm, -len);
  s.lineTo(-arm, -len);
  s.lineTo(-arm, -arm);
  s.lineTo(-len, -arm);
  s.lineTo(-len, arm);
  s.lineTo(-arm, arm);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.46,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.09,
    bevelSegments: 6
  });
  geo.center();
  return geo;
}

function buildHexFrameGeometry(outerR = 1.84, innerR = 1.54, depth = 0.3): THREE.ExtrudeGeometry {
  const outer = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(a) * outerR;
    const y = Math.sin(a) * outerR;
    if (i === 0) outer.moveTo(x, y);
    else outer.lineTo(x, y);
  }
  outer.closePath();

  const hole = new THREE.Path();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(a) * innerR;
    const y = Math.sin(a) * innerR;
    if (i === 0) hole.moveTo(x, y);
    else hole.lineTo(x, y);
  }
  hole.closePath();
  outer.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(outer, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.075,
    bevelSize: 0.055,
    bevelSegments: 6
  });
  geo.center();
  return geo;
}

/** Soft volumetric light beams, backlit emerald halo & wireframe lines behind the hero glass. */
function RefractionWorld() {
  const groupRef = useRef<THREE.Group>(null);
  const streak1Ref = useRef<THREE.Mesh>(null);
  const streak2Ref = useRef<THREE.Mesh>(null);
  const beam1MatRef = useRef<THREE.ShaderMaterial>(null);
  const beam2MatRef = useRef<THREE.ShaderMaterial>(null);
  const backlitMatRef = useRef<THREE.ShaderMaterial>(null);
  const { pointer } = useThree();
  const colorIntensity = useSceneStore((s) => s.debug.colorIntensity);
  const tealHaze = useSceneStore((s) => s.debug.tealHazeIntensity);
  const coralHaze = useSceneStore((s) => s.debug.coralHazeIntensity);

  const lineGeos = useMemo(() => {
    const specs: [number, number, number, number, number, number][] = [
      [-1.7, 0.88, -1.5, 1.7, 0.88, -1.5],
      [-1.7, 0.0, -1.7, 1.7, 0.0, -1.7],
      [-1.7, -0.88, -1.85, 1.7, -0.88, -1.85],
      [-0.85, -1.85, -1.9, -0.85, 1.85, -1.9],
      [0.85, -1.85, -1.9, 0.85, 1.85, -1.9]
    ];
    return specs.map(([x1, y1, z1, x2, y2, z2]) =>
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(x1, y1, z1),
        new THREE.Vector3(x2, y2, z2)
      ])
    );
  }, []);

  const beam1Uniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color(PALETTE.EMERALD) },
      uOpacity: { value: 0.78 }
    }),
    []
  );
  const beam2Uniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color(PALETTE.CORAL) },
      uOpacity: { value: 0.62 }
    }),
    []
  );
  const backlitUniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color(PALETTE.EMERALD) },
      uOpacity: { value: 0.42 }
    }),
    []
  );

  const fgColor = useMemo(() => new THREE.Color(PALETTE.FG), []);
  const emeraldColor = useMemo(() => new THREE.Color(PALETTE.EMERALD), []);
  const coralColor = useMemo(() => new THREE.Color(PALETTE.CORAL), []);
  const tealBrightColor = useMemo(() => new THREE.Color(PALETTE.TEAL_BRIGHT), []);

  useEffect(() => () => lineGeos.forEach((g) => g.dispose()), [lineGeos]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const isNarrow = window.innerWidth <= 900;
    const baseX = isNarrow ? 0 : 1.75;
    const baseY = isNarrow ? 1.15 : 0.14;
    if (groupRef.current) {
      const lerp = 1 - Math.exp(-3 * dt);
      groupRef.current.position.x = THREE.MathUtils.lerp(groupRef.current.position.x, baseX - pointer.x * 0.24, lerp);
      groupRef.current.position.y = THREE.MathUtils.lerp(groupRef.current.position.y, baseY - pointer.y * 0.16, lerp);
      const targetS = isNarrow ? 0.72 : 1;
      groupRef.current.scale.setScalar(THREE.MathUtils.lerp(groupRef.current.scale.x, targetS, lerp));
    }
    if (streak1Ref.current) {
      streak1Ref.current.position.y = Math.sin(t * 0.34) * 0.85;
    }
    if (streak2Ref.current) {
      streak2Ref.current.position.y = Math.cos(t * 0.26) * 0.9;
    }
    if (beam1MatRef.current) {
      beam1MatRef.current.uniforms.uColor.value.copy(fgColor).lerp(emeraldColor, colorIntensity);
      beam1MatRef.current.uniforms.uOpacity.value = 0.72 * Math.max(0.25, tealHaze);
    }
    if (beam2MatRef.current) {
      beam2MatRef.current.uniforms.uColor.value.copy(fgColor).lerp(coralColor, colorIntensity);
      beam2MatRef.current.uniforms.uOpacity.value = 0.58 * Math.max(0.2, coralHaze);
    }
    if (backlitMatRef.current) {
      backlitMatRef.current.uniforms.uColor.value.copy(fgColor).lerp(tealBrightColor, colorIntensity);
      backlitMatRef.current.uniforms.uOpacity.value = 0.72 * Math.max(0.2, tealHaze);
    }
  });

  const wireColor = useMemo(
    () => new THREE.Color(PALETTE.FG).lerp(new THREE.Color(PALETTE.EMERALD), colorIntensity * 0.65),
    [colorIntensity]
  );

  return (
    <group ref={groupRef} position={[1.75, 0.14, 0]} name="refraction-world">
      {/* Crisp white/emerald wireframe geometry behind the glass to bend cleanly */}
      {lineGeos.map((g, i) => (
        <lineSegments key={i} geometry={g}>
          <lineBasicMaterial color={wireColor} transparent opacity={0.28} />
        </lineSegments>
      ))}

      {/* Soft backlit emerald-teal glow directly behind the cross so light passes through */}
      <mesh position={[0, 0.04, -1.75]}>
        <planeGeometry args={[4.4, 4.4]} />
        <shaderMaterial
          ref={backlitMatRef}
          uniforms={backlitUniforms}
          vertexShader={SOFT_BEAM_VERT}
          fragmentShader={BACKLIT_GLOW_FRAG}
          transparent
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Silky Gaussian volumetric light streaks behind the glass (no hard box edges) */}
      <mesh ref={streak1Ref} position={[-0.95, 0.35, -2.05]} rotation={[0, 0, 0.44]}>
        <planeGeometry args={[0.92, 5.4]} />
        <shaderMaterial
          ref={beam1MatRef}
          uniforms={beam1Uniforms}
          vertexShader={SOFT_BEAM_VERT}
          fragmentShader={SOFT_BEAM_FRAG}
          transparent
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
      <mesh ref={streak2Ref} position={[0.96, -0.3, -2.2]} rotation={[0, 0, -0.38]}>
        <planeGeometry args={[0.78, 4.9]} />
        <shaderMaterial
          ref={beam2MatRef}
          uniforms={beam2Uniforms}
          vertexShader={SOFT_BEAM_VERT}
          fragmentShader={SOFT_BEAM_FRAG}
          transparent
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

export function HeroArtifact() {
  const groupRef = useRef<THREE.Group>(null);
  const floorGroupRef = useRef<THREE.Group>(null);
  const crossRimRef = useRef<THREE.ShaderMaterial>(null);
  const hexRimRef = useRef<THREE.ShaderMaterial>(null);
  const floorGlowMatRef = useRef<THREE.ShaderMaterial>(null);
  const horizonMatRef = useRef<THREE.ShaderMaterial>(null);
  const revealRef = useRef(0);
  const targetQuat = useMemo(() => new THREE.Quaternion(), []);
  const targetEuler = useMemo(() => new THREE.Euler(0, 0, 0, "YXZ"), []);
  const { pointer } = useThree();

  const route = useSceneStore((s) => s.route);
  const quality = useSceneStore((s) => s.quality);
  const reducedMotion = useSceneStore((s) => s.reducedMotion);
  const debug = useSceneStore((s) => s.debug);

  const useTransmission = QUALITY_PRESETS[quality].useTransmission && debug.transmission;

  const crossGeo = useMemo(() => buildCrossGeometry(), []);
  const hexGeo = useMemo(() => buildHexFrameGeometry(1.84, 1.54, 0.3), []);
  const ringGeo = useMemo(() => new THREE.TorusGeometry(2.18, 0.009, 12, 128), []);
  const tickGeo = useMemo(() => new THREE.BoxGeometry(0.03, 0.24, 0.03), []);

  const crossUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uReveal: { value: 0 },
      uGlitch: { value: 0 },
      uColorIntensity: { value: 1 },
      uEmerald: { value: new THREE.Color(PALETTE.EMERALD) },
      uTealBright: { value: new THREE.Color(PALETTE.TEAL_BRIGHT) },
      uCoral: { value: new THREE.Color(PALETTE.CORAL) },
      uFgColor: { value: new THREE.Color(PALETTE.FG) }
    }),
    []
  );

  const hexUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uReveal: { value: 0 },
      uGlitch: { value: 0 },
      uColorIntensity: { value: 1 },
      uEmerald: { value: new THREE.Color(PALETTE.EMERALD) },
      uTealBright: { value: new THREE.Color(PALETTE.TEAL_BRIGHT) },
      uCoral: { value: new THREE.Color(PALETTE.CORAL) },
      uFgColor: { value: new THREE.Color(PALETTE.FG) }
    }),
    []
  );

  const floorGlowUniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color(PALETTE.TEAL_BRIGHT) },
      uOpacity: { value: 0.38 }
    }),
    []
  );
  const floorReflectUniforms = useMemo(
    () => ({
      uTeal: { value: new THREE.Color(PALETTE.BG_DEEP) },
      uCoral: { value: new THREE.Color(PALETTE.CORAL) },
      uOpacity: { value: 0.32 }
    }),
    []
  );
  const horizonUniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color(PALETTE.CORAL_SOFT) },
      uOpacity: { value: 0.52 }
    }),
    []
  );

  const fgColor = useMemo(() => new THREE.Color(PALETTE.FG), []);
  const tealBrightColor = useMemo(() => new THREE.Color(PALETTE.TEAL_BRIGHT), []);
  const coralSoftColor = useMemo(() => new THREE.Color(PALETTE.CORAL_SOFT), []);

  useEffect(() => {
    return () => {
      crossGeo.dispose();
      hexGeo.dispose();
      ringGeo.dispose();
      tickGeo.dispose();
    };
  }, [crossGeo, hexGeo, ringGeo, tickGeo]);

  // Brief iridescent palette reveal sweep on entering hero (1.2s -> 0)
  useEffect(() => {
    if (route !== "hero") return;
    const obj = { r: revealRef.current };
    gsap.killTweensOf(obj);
    gsap.to(obj, {
      r: 1,
      duration: reducedMotion ? 0.3 : 1.2,
      ease: "expo.out",
      onUpdate: () => {
        revealRef.current = obj.r;
      }
    });
    return () => {
      gsap.killTweensOf(obj);
    };
  }, [route, reducedMotion]);

  const visible = route === "loading" || route === "hero";

  useFrame((state, delta) => {
    const group = groupRef.current;
    if (!group) return;

    const t = state.clock.elapsedTime;
    const dt = Math.min(delta, 0.05);

    const px = reducedMotion ? 0 : 0.28;
    const py = reducedMotion ? 0 : 0.42;
    targetEuler.set(
      0.16 + pointer.y * px + Math.sin(t * 0.4) * 0.045,
      Math.sin(t * 0.22) * 0.24 + pointer.x * py,
      Math.cos(t * 0.28) * 0.04
    );
    targetQuat.setFromEuler(targetEuler);
    group.quaternion.slerp(targetQuat, 1 - Math.exp(-3.4 * dt));

    const isNarrow = window.innerWidth <= 900;
    const targetX = isNarrow ? 0 : 1.75;
    const lerp = 1 - Math.exp(-4 * dt);
    group.position.x = THREE.MathUtils.lerp(group.position.x, targetX, lerp);
    group.position.y = (isNarrow ? 1.15 : 0.14) + Math.sin(t * 0.52) * (reducedMotion ? 0.015 : 0.06);
    const targetScale = isNarrow ? 0.72 : 1;
    group.scale.setScalar(THREE.MathUtils.lerp(group.scale.x, targetScale, lerp));

    if (floorGroupRef.current) {
      floorGroupRef.current.position.x = THREE.MathUtils.lerp(floorGroupRef.current.position.x, targetX, lerp);
      floorGroupRef.current.position.y = THREE.MathUtils.lerp(floorGroupRef.current.position.y, isNarrow ? -0.92 : -2.32, lerp);
    }

    for (const mat of [crossRimRef.current, hexRimRef.current]) {
      if (!mat) continue;
      mat.uniforms.uTime.value = t;
      mat.uniforms.uReveal.value = revealRef.current;
      mat.uniforms.uGlitch.value = reducedMotion ? 0 : debug.glitchAmount;
      mat.uniforms.uColorIntensity.value = debug.colorIntensity;
    }

    if (floorGlowMatRef.current) {
      floorGlowMatRef.current.uniforms.uColor.value.copy(fgColor).lerp(tealBrightColor, debug.colorIntensity);
      floorGlowMatRef.current.uniforms.uOpacity.value = 0.36 * Math.max(0.2, debug.tealHazeIntensity);
    }
    if (horizonMatRef.current) {
      horizonMatRef.current.uniforms.uColor.value.copy(fgColor).lerp(coralSoftColor, debug.colorIntensity);
      horizonMatRef.current.uniforms.uOpacity.value = 0.54 * Math.max(0.18, debug.coralHazeIntensity);
    }
  });

  const hexTint = useMemo(
    () => `#${new THREE.Color(PALETTE.FG).lerp(new THREE.Color(PALETTE.TEAL_BRIGHT), 0.18 * debug.colorIntensity).getHexString()}`,
    [debug.colorIntensity]
  );

  const ringColor = useMemo(
    () => `#${new THREE.Color(PALETTE.FG).lerp(new THREE.Color(PALETTE.TEAL_BRIGHT), debug.colorIntensity).getHexString()}`,
    [debug.colorIntensity]
  );

  const tickEmerald = useMemo(
    () => `#${new THREE.Color(PALETTE.FG).lerp(new THREE.Color(PALETTE.EMERALD), debug.colorIntensity).getHexString()}`,
    [debug.colorIntensity]
  );

  const tickCoral = useMemo(
    () => `#${new THREE.Color(PALETTE.FG).lerp(new THREE.Color(PALETTE.CORAL), debug.colorIntensity).getHexString()}`,
    [debug.colorIntensity]
  );

  if (!visible) return null;

  const samples = quality === "balanced" ? Math.min(6, debug.glassSamples) : debug.glassSamples;
  const resolution = quality === "balanced" ? Math.min(512, debug.glassResolution) : debug.glassResolution;

  return (
    <>
      <RefractionWorld />

      <group ref={groupRef} name="flakeclinic-dusk-wave-emblem">
        {/* Backlit emerald point light directly behind the cross so light passes through */}
        <pointLight
          position={[-0.2, 0.12, -1.55]}
          color={debug.colorIntensity > 0.12 ? PALETTE.EMERALD : PALETTE.FG}
          intensity={22 * Math.max(0.3, debug.tealHazeIntensity)}
          distance={8.5}
          decay={2}
        />
        {/* Warm coral sunset point light grazing the right/rear bevels (no front hotspot bulb) */}
        <pointLight
          position={[2.45, 0.15, -0.85]}
          color={debug.colorIntensity > 0.12 ? PALETTE.CORAL : PALETTE.FG}
          intensity={5.6 * Math.max(0.25, debug.coralHazeIntensity)}
          distance={7.5}
          decay={2}
        />

        {/* Clear optical wave-glass cross prism */}
        <mesh geometry={crossGeo} name="clinic-cross-core">
          {useTransmission ? (
            <MeshTransmissionMaterial
              backside
              samples={samples}
              resolution={resolution}
              transmission={1}
              roughness={debug.glassRoughness}
              thickness={debug.glassThickness}
              ior={debug.glassIor}
              chromaticAberration={debug.glassChromaticAberration}
              anisotropicBlur={0.04}
              clearcoat={debug.glassClearcoat}
              clearcoatRoughness={0.04}
              distortion={0.04}
              distortionScale={0.18}
              temporalDistortion={0}
              color={PALETTE.FG}
              attenuationColor={debug.colorIntensity > 0.15 ? debug.glassAttenuationColor : PALETTE.FG}
              attenuationDistance={debug.glassAttenuationDistance}
            />
          ) : (
            <meshPhysicalMaterial
              color={PALETTE.BG_DEEP}
              metalness={0.22}
              roughness={0.04}
              iridescence={1}
              iridescenceIOR={1.3}
              iridescenceThicknessRange={[debug.iridescenceThicknessMin, debug.iridescenceThicknessMax]}
              clearcoat={1}
              clearcoatRoughness={0.04}
              transparent
              opacity={0.72}
            />
          )}
        </mesh>

        {/* Grazing-angle emerald -> teal -> coral thin-film spectral rim over cross */}
        <mesh geometry={crossGeo} scale={1.012}>
          <shaderMaterial
            ref={crossRimRef}
            vertexShader={heroVert}
            fragmentShader={heroFrag}
            uniforms={crossUniforms}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>

        {/* Clear iridescent hexagonal containment frame */}
        <mesh geometry={hexGeo} name="sandbox-hex-frame">
          <meshPhysicalMaterial
            color={hexTint}
            metalness={0.2}
            roughness={0.03}
            ior={1.5}
            reflectivity={1}
            clearcoat={1}
            clearcoatRoughness={0.03}
            iridescence={1}
            iridescenceIOR={1.3}
            iridescenceThicknessRange={[debug.iridescenceThicknessMin, debug.iridescenceThicknessMax]}
            transparent
            opacity={0.25}
            depthWrite={false}
          />
        </mesh>
        <mesh geometry={hexGeo} scale={1.008}>
          <shaderMaterial
            ref={hexRimRef}
            vertexShader={heroVert}
            fragmentShader={heroFrag}
            uniforms={hexUniforms}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>

        {/* Restraint: 1 thin luminous ring + 3 calibration ticks */}
        <mesh geometry={ringGeo} rotation={[Math.PI * 0.12, -0.14, 0]}>
          <meshBasicMaterial color={ringColor} transparent opacity={0.22} />
        </mesh>
        {[0, 1, 2].map((i) => {
          const a = (i / 3) * Math.PI * 2 - Math.PI / 2;
          return (
            <mesh
              key={i}
              geometry={tickGeo}
              position={[Math.cos(a) * 2.02, Math.sin(a) * 2.02, 0]}
              rotation={[0, 0, a + Math.PI / 2]}
            >
              <meshBasicMaterial color={i === 0 ? tickCoral : tickEmerald} transparent opacity={0.62} />
            </mesh>
          );
        })}
      </group>

      {/* Reflective dark floor with ContactShadows, teal underglow & coral sunset horizon line */}
      <group ref={floorGroupRef} position={[1.75, -2.32, -0.25]} name="dusk-wave-floor">
        <ContactShadows
          position={[0, 0.02, 0]}
          opacity={0.5}
          scale={8.5}
          blur={2.4}
          far={4.2}
          color={PALETTE.BG}
        />
        <mesh position={[0, 0.0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[6.8, 6.8]} />
          <shaderMaterial
            ref={floorGlowMatRef}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            uniforms={floorGlowUniforms}
            vertexShader={SOFT_BEAM_VERT}
            fragmentShader={BACKLIT_GLOW_FRAG}
          />
        </mesh>
        {/* Soft feathered dark-teal reflective floor wash (zero hard rectangle edges) */}
        <mesh position={[0, -0.01, -0.15]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[10.5, 8.5]} />
          <shaderMaterial
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            uniforms={floorReflectUniforms}
            vertexShader={SOFT_BEAM_VERT}
            fragmentShader={FLOOR_REFLECT_FRAG}
          />
        </mesh>
        {/* Thin warm coral horizon line behind the floor reflection */}
        <mesh position={[0, 0.03, -2.2]}>
          <planeGeometry args={[8.6, 0.28]} />
          <shaderMaterial
            ref={horizonMatRef}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            uniforms={horizonUniforms}
            vertexShader={SOFT_BEAM_VERT}
            fragmentShader={HORIZON_LINE_FRAG}
          />
        </mesh>
      </group>
    </>
  );
}
