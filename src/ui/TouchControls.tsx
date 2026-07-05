/**
 * On-screen controls for touch devices. Placed at the bottom corners
 * so they never cover the play area. Uses pointerdown for zero-delay input.
 */
import { inputBridge } from "../game/inputBridge";
import { useGameStore } from "../game/useGameStore";

export function TouchControls() {
  const phase = useGameStore((s) => s.phase);
  if (phase !== "playing") return null;

  const press = (fn: () => void) => (e: React.PointerEvent) => {
    e.preventDefault();
    fn();
  };

  return (
    <div className="touch-controls" aria-hidden>
      <div className="touch-group">
        <button className="touch-btn" onPointerDown={press(() => inputBridge.moveLeft())}>◀</button>
        <button className="touch-btn" onPointerDown={press(() => inputBridge.moveRight())}>▶</button>
      </div>
      <button className="touch-btn touch-jump" onPointerDown={press(() => inputBridge.jump())}>▲</button>
    </div>
  );
}
