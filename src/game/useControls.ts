/**
 * Keyboard input. Mounted once per run (the game scene is keyed by runId),
 * so listeners are always cleaned up and never duplicated after a restart.
 */
import { useEffect } from "react";
import type { MutableRefObject } from "react";
import { Engine } from "./engine";
import { useGameStore } from "./useGameStore";

export function useControls(engineRef: MutableRefObject<Engine | null>) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return; // ignore held-key auto-repeat
      const { phase, togglePause, restart, start } = useGameStore.getState();
      const key = e.key.toLowerCase();

      // Pause / resume
      if (key === "p" || key === "escape") {
        if (phase === "playing" || phase === "paused") {
          e.preventDefault();
          togglePause();
        }
        return;
      }
      // Restart
      if (key === "r") {
        if (phase === "playing" || phase === "gameover" || phase === "paused") {
          restart();
        }
        return;
      }
      // Start from the start screen with space/enter (jump-before-start case)
      if (phase === "start" && (key === " " || key === "enter")) {
        e.preventDefault();
        start();
        return;
      }
      if (phase !== "playing") return;

      const engine = engineRef.current;
      if (!engine) return;
      if (key === "a" || key === "arrowleft") {
        e.preventDefault();
        engine.moveLeft();
      } else if (key === "d" || key === "arrowright") {
        e.preventDefault();
        engine.moveRight();
      } else if (key === " " || key === "w" || key === "arrowup") {
        e.preventDefault();
        engine.jump();
      }
    };

    // Auto-pause when the tab loses focus.
    const onBlur = () => useGameStore.getState().pause();
    const onVisibility = () => {
      if (document.hidden) useGameStore.getState().pause();
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [engineRef]);
}
