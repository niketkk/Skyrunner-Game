/**
 * Player visuals: a little capsule-ish robot built from primitives.
 * Reads the engine's player state each frame; adds squash/stretch,
 * lean, run-bob and a blob shadow.
 */
import { useRef } from "react";
import type { MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Engine } from "./engine";
import { COLORS } from "./constants";
import { useGameStore } from "./useGameStore";

interface Props {
  engineRef: MutableRefObject<Engine | null>;
}

export function Player({ engineRef }: Props) {
  const group = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const shadow = useRef<THREE.Mesh>(null);
  const flashMat = useRef<THREE.MeshStandardMaterial>(null);

  useFrame((state) => {
    const engine = engineRef.current;
    const g = group.current;
    const b = body.current;
    if (!engine || !g || !b) return;
    const p = engine.player;
    const paused = useGameStore.getState().phase === "paused";

    g.position.set(p.x, p.y, 0);

    if (!paused) {
      // Lean into lane changes.
      const lean = THREE.MathUtils.clamp(-p.vx * 0.045, -0.42, 0.42);
      b.rotation.z += (lean - b.rotation.z) * 0.25;

      // Squash & stretch: stretch while rising, squash right after landing.
      const sinceLand = engine.time - p.lastLandAt;
      const sinceJump = engine.time - p.lastJumpAt;
      let sy = 1;
      if (!p.grounded) {
        sy = 1 + THREE.MathUtils.clamp(p.vy * 0.014, -0.16, 0.22);
      } else if (sinceLand < 0.18) {
        sy = 0.78 + (sinceLand / 0.18) * 0.22;
      } else if (sinceJump < 0.12) {
        sy = 1.2;
      }
      const sxz = 1 + (1 - sy) * 0.6;
      b.scale.set(sxz, sy, sxz);

      // Run bob while grounded.
      const bob = p.grounded ? Math.abs(Math.sin(engine.time * 12)) * 0.06 : 0;
      b.position.y = 0.55 + bob;
    }

    // Death flash.
    if (flashMat.current) {
      flashMat.current.emissiveIntensity = p.dead
        ? 1.5 + Math.sin(state.clock.elapsedTime * 30) * 1.2
        : 0.25;
    }

    // Blob shadow: sits on the platform below, fades with height.
    if (shadow.current) {
      // Shadow sits on the platform strip below the player, hidden over gaps.
      const near = engine.segments.find(
        (s) => s.startZ <= 0 && s.startZ + s.length >= 0
      );
      let gy: number | null = null;
      if (near) {
        const localZ = -near.startZ;
        if (localZ <= near.platformLen) {
          for (let l = 0; l < 3; l++) {
            if (near.lanes[l] && Math.abs(p.x - [-2.2, 0, 2.2][l]) <= 1.28) {
              gy = near.raised;
              break;
            }
          }
        }
      }
      if (gy === null) {
        shadow.current.visible = false;
      } else {
        shadow.current.visible = true;
        shadow.current.position.set(p.x, gy + 0.02, 0);
        const h = Math.max(0, p.y - gy);
        const s = THREE.MathUtils.clamp(1 - h * 0.14, 0.35, 1);
        shadow.current.scale.setScalar(s);
        (shadow.current.material as THREE.MeshBasicMaterial).opacity =
          0.28 * s;
      }
    }
  });

  return (
    <>
      <group ref={group}>
        <group ref={body} position={[0, 0.55, 0]}>
          {/* Torso */}
          <mesh castShadow>
            <capsuleGeometry args={[0.3, 0.45, 6, 12]} />
            <meshStandardMaterial
              ref={flashMat}
              color={COLORS.player}
              emissive={COLORS.player}
              emissiveIntensity={0.25}
              roughness={0.35}
            />
          </mesh>
          {/* Visor */}
          <mesh position={[0, 0.18, -0.2]}>
            <boxGeometry args={[0.34, 0.14, 0.16]} />
            <meshStandardMaterial
              color="#1c2350"
              emissive="#6ef3ff"
              emissiveIntensity={0.9}
              roughness={0.2}
            />
          </mesh>
          {/* Little jet fins */}
          <mesh position={[0.3, -0.15, 0.14]} rotation={[0, 0, -0.4]}>
            <boxGeometry args={[0.1, 0.3, 0.1]} />
            <meshStandardMaterial color={COLORS.playerAccent} roughness={0.5} />
          </mesh>
          <mesh position={[-0.3, -0.15, 0.14]} rotation={[0, 0, 0.4]}>
            <boxGeometry args={[0.1, 0.3, 0.1]} />
            <meshStandardMaterial color={COLORS.playerAccent} roughness={0.5} />
          </mesh>
        </group>
      </group>
      {/* Fake blob shadow (cheap + always readable) */}
      <mesh ref={shadow} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.42, 20]} />
        <meshBasicMaterial color="#0a0f2e" transparent opacity={0.28} depthWrite={false} />
      </mesh>
    </>
  );
}
