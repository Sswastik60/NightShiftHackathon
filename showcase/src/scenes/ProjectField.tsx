import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { PALETTE, QUALITY_PRESETS } from "../lib/constants";
import { useSceneStore } from "../store/useSceneStore";

/**
 * Floating white-emerald sea-spray particles with sparse coral highlights for glass refraction.
 */
export function ProjectField() {
  const pointsRef = useRef<THREE.Points>(null);
  const quality = useSceneStore((s) => s.quality);
  const reducedMotion = useSceneStore((s) => s.reducedMotion);
  const debugCount = useSceneStore((s) => s.debug.particleCount);
  const colorIntensity = useSceneStore((s) => s.debug.colorIntensity);

  const count = Math.min(debugCount, QUALITY_PRESETS[quality].particles);

  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);

    const emerald = new THREE.Color(PALETTE.EMERALD);
    const tealBright = new THREE.Color(PALETTE.TEAL_BRIGHT);
    const coral = new THREE.Color(PALETTE.CORAL);
    const fg = new THREE.Color(PALETTE.FG);

    for (let i = 0; i < count; i++) {
      const s1 = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
      const s2 = Math.sin(i * 39.3468 + 11.135) * 24634.6345;
      const s3 = Math.sin(i * 73.156 + 52.235) * 95124.2134;
      const rx = s1 - Math.floor(s1);
      const ry = s2 - Math.floor(s2);
      const rz = s3 - Math.floor(s3);

      positions[i * 3] = (rx - 0.5) * 22;
      positions[i * 3 + 1] = (ry - 0.5) * 14;
      positions[i * 3 + 2] = -rz * 14 - 1.8;

      const base = i % 7 === 0 ? coral : i % 3 === 0 ? emerald : i % 2 === 0 ? tealBright : fg;
      const c = fg.clone().lerp(base, colorIntensity);
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    return geo;
  }, [count, colorIntensity]);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  useFrame((state) => {
    const pts = pointsRef.current;
    if (!pts) return;
    const t = state.clock.elapsedTime;
    const speed = reducedMotion ? 0.01 : 0.036;
    pts.rotation.y = Math.sin(t * speed) * 0.1;
    pts.rotation.x = Math.cos(t * speed * 0.7) * 0.04;
  });

  return (
    <points ref={pointsRef} geometry={geometry} name="project-field">
      <pointsMaterial
        size={0.048}
        vertexColors
        transparent
        opacity={0.7}
        sizeAttenuation
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}
