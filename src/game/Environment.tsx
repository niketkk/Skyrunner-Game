/**
 * Sky, lights, drifting clouds and distant floating islands.
 * Everything is simple geometry — no external assets.
 */
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { COLORS } from "./constants";
import { useGameStore } from "./useGameStore";

const skyVertex = /* glsl */ `
  varying vec3 vPos;
  void main() {
    vPos = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const skyFragment = /* glsl */ `
  varying vec3 vPos;
  uniform vec3 topColor;
  uniform vec3 bottomColor;
  void main() {
    float h = normalize(vPos).y * 0.5 + 0.5;
    gl_FragColor = vec4(mix(bottomColor, topColor, smoothstep(0.0, 0.9, h)), 1.0);
  }
`;

function SkyDome() {
  const uniforms = useMemo(
    () => ({
      topColor: { value: new THREE.Color(COLORS.skyTop) },
      bottomColor: { value: new THREE.Color(COLORS.skyBottom) },
    }),
    []
  );
  return (
    <mesh scale={[400, 400, 400]}>
      <sphereGeometry args={[1, 24, 16]} />
      <shaderMaterial
        vertexShader={skyVertex}
        fragmentShader={skyFragment}
        uniforms={uniforms}
        side={THREE.BackSide}
        depthWrite={false}
      />
    </mesh>
  );
}

const cloudMat = new THREE.MeshStandardMaterial({
  color: COLORS.cloud, roughness: 1, transparent: true, opacity: 0.85,
});
const cloudGeo = new THREE.SphereGeometry(1, 10, 8);

function Cloud({ seed }: { seed: number }) {
  const group = useRef<THREE.Group>(null);
  const data = useMemo(() => {
    const r = mulberry(seed);
    return {
      x: (r() - 0.5) * 90,
      y: 4 + r() * 14,
      z: -30 - r() * 120,
      speed: 0.4 + r() * 0.7,
      scale: 1.4 + r() * 2.2,
      puffs: Array.from({ length: 3 }, () => ({
        dx: (r() - 0.5) * 2.2, dy: (r() - 0.5) * 0.5, s: 0.5 + r() * 0.7,
      })),
    };
  }, [seed]);

  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    if (useGameStore.getState().phase === "playing") {
      g.position.z += data.speed * dt * 4;
      if (g.position.z > 20) g.position.z = -150;
    }
  });

  return (
    <group ref={group} position={[data.x, data.y, data.z]} scale={data.scale}>
      <mesh geometry={cloudGeo} material={cloudMat} scale={[1.6, 0.7, 1]} />
      {data.puffs.map((p, i) => (
        <mesh key={i} geometry={cloudGeo} material={cloudMat}
          position={[p.dx, p.dy, 0]} scale={[p.s * 1.4, p.s * 0.7, p.s]} />
      ))}
    </group>
  );
}

const islandRock = new THREE.MeshStandardMaterial({ color: "#3b3f8f", roughness: 0.9 });
const islandGrass = new THREE.MeshStandardMaterial({ color: "#58d8b4", roughness: 0.8 });

function Island({ seed }: { seed: number }) {
  const data = useMemo(() => {
    const r = mulberry(seed * 7 + 3);
    return {
      x: (r() > 0.5 ? 1 : -1) * (18 + r() * 40),
      y: -6 + r() * 16,
      z: -50 - r() * 90,
      scale: 2 + r() * 4,
    };
  }, [seed]);
  return (
    <group position={[data.x, data.y, data.z]} scale={data.scale}>
      <mesh material={islandGrass} position={[0, 0.25, 0]}>
        <cylinderGeometry args={[1.2, 1.1, 0.5, 8]} />
      </mesh>
      <mesh material={islandRock} position={[0, -0.7, 0]}>
        <coneGeometry args={[1.1, 1.9, 8]} />
      </mesh>
    </group>
  );
}

/** Deterministic tiny PRNG so the environment is stable across renders. */
function mulberry(a: number) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function Environment() {
  return (
    <>
      <SkyDome />
      <ambientLight intensity={0.65} color="#cfd8ff" />
      <directionalLight
        position={[6, 12, 6]}
        intensity={1.3}
        color="#fff4e0"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-12}
        shadow-camera-right={12}
        shadow-camera-top={12}
        shadow-camera-bottom={-12}
        shadow-camera-near={1}
        shadow-camera-far={40}
      />
      <fog attach="fog" args={["#5f8cff", 45, 150]} />
      {Array.from({ length: 10 }, (_, i) => (
        <Cloud key={i} seed={i + 1} />
      ))}
      {Array.from({ length: 7 }, (_, i) => (
        <Island key={i} seed={i + 1} />
      ))}
    </>
  );
}
