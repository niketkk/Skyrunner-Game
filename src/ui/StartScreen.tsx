import { useGameStore } from "../game/useGameStore";
import { sfx } from "../game/audio";

export function StartScreen() {
  const start = useGameStore((s) => s.start);
  const best = useGameStore((s) => s.best);
  const reducedMotion = useGameStore((s) => s.reducedMotion);
  const toggleReducedMotion = useGameStore((s) => s.toggleReducedMotion);

  return (
    <div className="overlay">
      <div className="panel">
        <h1 className="title">
          Skybound<span className="title-accent">Runner</span>
        </h1>
        <p className="tagline">Run the sky. Dodge, jump, collect. Don't look down.</p>

        <button
          className="btn btn-primary"
          onClick={() => {
            sfx.start();
            start();
          }}
        >
          Start Run
        </button>

        {best > 0 && <p className="best-line">Best score: {best.toLocaleString()}</p>}

        <div className="controls-grid">
          <div><kbd>A</kbd><kbd>←</kbd> / <kbd>D</kbd><kbd>→</kbd> move</div>
          <div><kbd>Space</kbd> / <kbd>W</kbd> jump (twice for double jump)</div>
          <div><kbd>P</kbd> / <kbd>Esc</kbd> pause</div>
          <div><kbd>R</kbd> restart</div>
        </div>

        <label className="toggle-line">
          <input type="checkbox" checked={reducedMotion} onChange={toggleReducedMotion} />
          Reduced motion
        </label>
      </div>
    </div>
  );
}
