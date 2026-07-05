import { useGameStore } from "../game/useGameStore";

export function PauseScreen() {
  const resume = useGameStore((s) => s.resume);
  const restart = useGameStore((s) => s.restart);

  return (
    <div className="overlay overlay-dim">
      <div className="panel">
        <h2 className="subtitle">Paused</h2>
        <button className="btn btn-primary" onClick={resume}>Resume</button>
        <button className="btn btn-ghost" onClick={restart}>Restart</button>
        <p className="hint">
          <kbd>A</kbd>/<kbd>D</kbd> move · <kbd>Space</kbd> jump · <kbd>P</kbd> resume · <kbd>R</kbd> restart
        </p>
      </div>
    </div>
  );
}
