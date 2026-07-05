import { useGameStore } from "../game/useGameStore";
import { sfx } from "../game/audio";

export function GameOverScreen() {
  const score = useGameStore((s) => s.score);
  const coins = useGameStore((s) => s.coins);
  const best = useGameStore((s) => s.best);
  const isNewBest = useGameStore((s) => s.isNewBest);
  const restart = useGameStore((s) => s.restart);

  return (
    <div className="overlay overlay-dim">
      <div className="panel">
        <h2 className="subtitle">Game Over</h2>
        {isNewBest && <div className="new-best">★ New best score! ★</div>}
        <div className="final-stats">
          <div className="stat">
            <span className="stat-label">Final score</span>
            <span className="stat-value">{score.toLocaleString()}</span>
          </div>
          <div className="stat">
            <span className="stat-label">Coins</span>
            <span className="stat-value coin-value">{coins}</span>
          </div>
          <div className="stat">
            <span className="stat-label">Best</span>
            <span className="stat-value">{best.toLocaleString()}</span>
          </div>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => {
            sfx.start();
            restart();
          }}
        >
          Run Again
        </button>
        <p className="hint">or press <kbd>R</kbd></p>
      </div>
    </div>
  );
}
