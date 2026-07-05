/**
 * Scene orchestrator: creates the engine for this run, drives the
 * simulation from useFrame, syncs the HUD, moves the camera, and
 * wires audio/particles to engine events.
 */
import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { Engine } from "./engine";
import { useGameStore } from "./useGameStore";
import { useControls } from "./useControls";
import { inputBridge } from "./inputBridge";
import { sfx } from "./audio";
import { Player } from "./Player";
import { World } from "./World";
import { Environment } from "./Environment";
import { Effects, EffectsHandle } from "./Effects";
import { COLORS } from "./constants";

function GameScene() {
  const engineRef = useRef<Engine | null>(null);
  const effectsRef = useRef<EffectsHandle>(null);
  const shake = useRef(0);
  const hudTimer = useRef(0);
  const runDustTimer = useRef(0);
  const { camera } = useThree();

  // One engine per run; the whole scene is keyed by runId so this is fresh.
  const engine = useMemo(() => {
    const e = new Engine({
      onCoin: (x, y, z) => {
        sfx.coin();
        effectsRef.current?.burst(x, y, z, COLORS.coin, 8, 2.2, 2.6);
      },
      onJump: (double) => {
        double ? sfx.doubleJump() : sfx.jump();
        const p = e.player;
        effectsRef.current?.burst(p.x, p.y + 0.05, 0, "#bfeaff", double ? 8 : 5, 1.6, 1.2);
      },
      onLand: (x, y) => {
        sfx.land();
        effectsRef.current?.burst(x, y + 0.05, 0, "#e8f4ff", 6, 2.2, 0.8);
      },
      onGameOver: () => {
        sfx.hit();
        const p = e.player;
        effectsRef.current?.burst(p.x, p.y + 0.6, 0, "#ff5d73", 16, 3.5, 3);
        if (!useGameStore.getState().reducedMotion) shake.current = 0.6;
        useGameStore.getState().gameOver(e.score, e.coinsCollected);
      },
    });
    return e;
  }, []);
  engineRef.current = engine;

  useControls(engineRef);

  // Bind touch controls for this run.
  useEffect(() => {
    inputBridge.moveLeft = () => engine.moveLeft();
    inputBridge.moveRight = () => engine.moveRight();
    inputBridge.jump = () => engine.jump();
    return () => {
      inputBridge.moveLeft = () => {};
      inputBridge.moveRight = () => {};
      inputBridge.jump = () => {};
    };
  }, [engine]);

  useFrame((state, dt) => {
    const { phase, setHud, reducedMotion } = useGameStore.getState();

    if (phase === "playing") {
      engine.update(dt);

      // Throttled HUD sync (~8x/sec) so React isn't re-rendering every frame.
      hudTimer.current += dt;
      if (hudTimer.current > 0.12) {
        hudTimer.current = 0;
        setHud(engine.score, engine.coinsCollected, engine.level);
      }

      // Run dust while grounded.
      runDustTimer.current += dt;
      if (engine.player.grounded && runDustTimer.current > 0.16 && !reducedMotion) {
        runDustTimer.current = 0;
        effectsRef.current?.burst(
          engine.player.x, engine.player.y + 0.03, 0.25, "#ffffff", 1, 0.7, 0.5
        );
      }
    }

    // Camera: smooth third-person follow, gentle shake on death.
    const p = engine.player;
    const followX = p.x * 0.55;
    const followY = 3.3 + Math.max(0, p.y) * 0.35;
    const t = 1 - Math.exp(-6 * dt);
    camera.position.x += (followX - camera.position.x) * t;
    camera.position.y += (followY - camera.position.y) * t;
    camera.position.z += (6.4 - camera.position.z) * t;

    if (shake.current > 0) {
      shake.current = Math.max(0, shake.current - dt * 1.2);
      const s = shake.current * 0.25;
      camera.position.x += (Math.random() - 0.5) * s;
      camera.position.y += (Math.random() - 0.5) * s;
    }
    camera.lookAt(p.x * 0.7, 1.1 + Math.max(0, p.y) * 0.4, -7);
    void state;
  });

  return (
    <>
      <Environment />
      <World engineRef={engineRef} />
      <Player engineRef={engineRef} />
      <Effects ref={effectsRef} />
    </>
  );
}

export function Game() {
  const runId = useGameStore((s) => s.runId);
  return (
    <Canvas
      shadows
      dpr={[1, 1.75]}
      camera={{ position: [0, 3.3, 6.4], fov: 60, near: 0.1, far: 450 }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
    >
      {/* Keying by runId remounts everything: clean restart, no leaked state. */}
      <GameScene key={runId} />
    </Canvas>
  );
}
