import { useGameStore } from "../game/useGameStore";

export function HUD() {
  const score = useGameStore((s) => s.score);
  const coins = useGameStore((s) => s.coins);
  const level = useGameStore((s) => s.level);
  const best = useGameStore((s) => s.best);
  const muted = useGameStore((s) => s.muted);
  const pause = useGameStore((s) => s.pause);
  const toggleMute = useGameStore((s) => s.toggleMute);

  return (
    <div className="hud">
      <div className="hud-left">
        <div className="stat">
          <span className="stat-label">Score</span>
          <span className="stat-value">{score.toLocaleString()}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Coins</span>
          <span className="stat-value coin-value">{coins}</span>
        </div>
        <div className="stat small">
          <span className="stat-label">Level {level}</span>
          <span className="stat-label">Best {best.toLocaleString()}</span>
        </div>
      </div>
      <div className="hud-right">
        <button className="icon-btn" onClick={toggleMute} aria-label={muted ? "Unmute" : "Mute"}>
          {muted ? "🔇" : "🔊"}
        </button>
        <button className="icon-btn" onClick={pause} aria-label="Pause">
          ❚❚
        </button>
      </div>
    </div>
  );
}
