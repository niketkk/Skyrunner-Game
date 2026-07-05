/**
 * Renders one segment: lane strips (platform), obstacles, and coins.
 * Geometries and materials are module-level singletons so every segment
 * reuses them (no per-segment allocations).
 */
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Segment, Obstacle, Coin, Engine } from "./engine";
import { LANES, LANE_WIDTH, SEGMENT, COLORS } from "./constants";
import { useGameStore } from "./useGameStore";

// ---- shared geometries / materials (reused across all segments) ----
const stripGeo = new THREE.BoxGeometry(LANE_WIDTH - 0.08, SEGMENT.THICKNESS, 1);
const topMat = new THREE.MeshStandardMaterial({ color: COLORS.platformTop, roughness: 0.6 });
const raisedMat = new THREE.MeshStandardMaterial({ color: COLORS.platformRaised, roughness: 0.6 });
const edgeGeo = new THREE.BoxGeometry(LANE_WIDTH - 0.08, 0.08, 1);
const edgeMat = new THREE.MeshStandardMaterial({
  color: "#ffffff", emissive: "#8be9ff", emissiveIntensity: 0.5, roughness: 0.3,
});

const lowObsGeo = new THREE.BoxGeometry(1, 1, 1);
const lowObsMat = new THREE.MeshStandardMaterial({
  color: COLORS.obstacleLow, emissive: COLORS.obstacleLow, emissiveIntensity: 0.35, roughness: 0.4,
});
const tallObsMat = new THREE.MeshStandardMaterial({
  color: COLORS.obstacleTall, emissive: COLORS.obstacleTall, emissiveIntensity: 0.3, roughness: 0.4,
});
const moverMat = new THREE.MeshStandardMaterial({
  color: COLORS.obstacleMover, emissive: COLORS.obstacleMover, emissiveIntensity: 0.4, roughness: 0.4,
});
const stripeMat = new THREE.MeshBasicMaterial({ color: "#ffffff" });
const stripeGeo = new THREE.BoxGeometry(1.001, 0.12, 1.001);

const coinGeo = new THREE.TorusGeometry(0.28, 0.11, 10, 20);
const coinMat = new THREE.MeshStandardMaterial({
  color: COLORS.coin, emissive: COLORS.coin, emissiveIntensity: 0.8,
  metalness: 0.6, roughness: 0.25,
});

function obstacleMaterial(kind: Obstacle["kind"]) {
  if (kind === "low") return lowObsMat;
  if (kind === "tall") return tallObsMat;
  return moverMat;
}

function ObstacleMesh({ obs, engine }: { obs: Obstacle; engine: Engine }) {
  const group = useRef<THREE.Group>(null);
  useFrame(() => {
    if (!group.current) return;
    // Movers slide; the engine owns the authoritative x.
    group.current.position.x = obs.x;
    if (obs.kind === "mover" && useGameStore.getState().phase === "playing") {
      group.current.rotation.y = Math.sin(engine.time * 3) * 0.06;
    }
  });
  return (
    <group ref={group} position={[obs.x, obs.y + obs.h / 2, obs.z]}>
      <mesh geometry={lowObsGeo} material={obstacleMaterial(obs.kind)}
        scale={[obs.w, obs.h, obs.d]} castShadow />
      {/* warning stripe: danger is readable by shape + stripe, not color alone */}
      <mesh geometry={stripeGeo} material={stripeMat}
        scale={[obs.w, 1, obs.d]} position={[0, obs.h * 0.18, 0]} />
    </group>
  );
}

function CoinMesh({ coin, engine }: { coin: Coin; engine: Engine }) {
  const mesh = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const m = mesh.current;
    if (!m) return;
    const paused = useGameStore.getState().phase === "paused";
    if (coin.taken) {
      // Pop animation, then hide.
      const t = engine.time - coin.takenAt;
      const s = Math.max(0, 1 - t * 6);
      m.scale.setScalar(s * 1.4);
      m.visible = s > 0;
      return;
    }
    if (!paused) {
      m.rotation.y = engine.time * 2.4;
      m.position.y = coin.y + Math.sin(engine.time * 3 + coin.z) * 0.08;
    }
  });
  return (
    <mesh ref={mesh} geometry={coinGeo} material={coinMat}
      position={[LANES[coin.lane], coin.y, coin.z]} rotation={[0, 0, 0]} />
  );
}

export function PlatformSegment({ seg, engine }: { seg: Segment; engine: Engine }) {
  const group = useRef<THREE.Group>(null);
  useFrame(() => {
    if (group.current) group.current.position.z = seg.startZ;
  });

  const mat = seg.raised > 0 ? raisedMat : topMat;
  return (
    <group ref={group} position={[0, 0, seg.startZ]}>
      {seg.lanes.map((exists, l) =>
        exists ? (
          <group key={l}>
            <mesh
              geometry={stripGeo}
              material={mat}
              position={[LANES[l], seg.raised - SEGMENT.THICKNESS / 2, seg.platformLen / 2]}
              scale={[1, 1, seg.platformLen]}
              receiveShadow
            />
            {/* glowing rims: take-off edge (z=0) and, for gap segments,
                the landing edge on the far side of the gap */}
            <mesh
              geometry={edgeGeo}
              material={edgeMat}
              position={[LANES[l], seg.raised - 0.03, 0.15]}
              scale={[1, 1, 0.3]}
            />
            {seg.platformLen < seg.length && (
              <mesh
                geometry={edgeGeo}
                material={edgeMat}
                position={[LANES[l], seg.raised - 0.03, seg.platformLen - 0.15]}
                scale={[1, 1, 0.3]}
              />
            )}
          </group>
        ) : null
      )}
      {seg.obstacles.map((o, i) => (
        <ObstacleMesh key={i} obs={o} engine={engine} />
      ))}
      {seg.coins.map((c, i) => (
        <CoinMesh key={i} coin={c} engine={engine} />
      ))}
    </group>
  );
}
