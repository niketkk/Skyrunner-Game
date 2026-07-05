/**
 * Lightweight pooled particle system: a fixed set of reusable meshes,
 * no allocations during gameplay.
 */
import { useMemo, useRef, useImperativeHandle, forwardRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGameStore } from "./useGameStore";

const POOL_SIZE = 60;

interface Particle {
  active: boolean;
  life: number;
  maxLife: number;
  vel: THREE.Vector3;
  baseScale: number;
}

export interface EffectsHandle {
  burst: (
    x: number, y: number, z: number,
    color: string, count: number, speed?: number, up?: number
  ) => void;
}

const particleGeo = new THREE.SphereGeometry(0.09, 6, 6);

export const Effects = forwardRef<EffectsHandle>(function Effects(_, ref) {
  const meshRefs = useRef<Array<THREE.Mesh | null>>([]);
  const particles = useMemo<Particle[]>(
    () =>
      Array.from({ length: POOL_SIZE }, () => ({
        active: false, life: 0, maxLife: 1,
        vel: new THREE.Vector3(), baseScale: 1,
      })),
    []
  );
  const cursor = useRef(0);

  useImperativeHandle(ref, () => ({
    burst(x, y, z, color, count, speed = 2.5, up = 2.2) {
      if (useGameStore.getState().reducedMotion) count = Math.min(count, 3);
      for (let i = 0; i < count; i++) {
        const idx = cursor.current;
        cursor.current = (cursor.current + 1) % POOL_SIZE;
        const p = particles[idx];
        const mesh = meshRefs.current[idx];
        if (!mesh) continue;
        p.active = true;
        p.maxLife = 0.45 + Math.random() * 0.3;
        p.life = p.maxLife;
        p.baseScale = 0.7 + Math.random() * 0.9;
        const a = Math.random() * Math.PI * 2;
        const s = speed * (0.4 + Math.random() * 0.6);
        p.vel.set(Math.cos(a) * s, up * (0.5 + Math.random() * 0.8), Math.sin(a) * s);
        mesh.position.set(x, y, z);
        (mesh.material as THREE.MeshBasicMaterial).color.set(color);
        mesh.visible = true;
      }
    },
  }));

  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05);
    for (let i = 0; i < POOL_SIZE; i++) {
      const p = particles[i];
      if (!p.active) continue;
      const mesh = meshRefs.current[i];
      if (!mesh) continue;
      p.life -= d;
      if (p.life <= 0) {
        p.active = false;
        mesh.visible = false;
        continue;
      }
      p.vel.y -= 7 * d;
      mesh.position.addScaledVector(p.vel, d);
      const t = p.life / p.maxLife;
      mesh.scale.setScalar(p.baseScale * t);
      (mesh.material as THREE.MeshBasicMaterial).opacity = t;
    }
  });

  return (
    <group>
      {Array.from({ length: POOL_SIZE }, (_, i) => (
        <mesh
          key={i}
          ref={(m) => (meshRefs.current[i] = m)}
          geometry={particleGeo}
          visible={false}
        >
          <meshBasicMaterial transparent opacity={1} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
});
