import { Game } from "./game/Game";
import { HUD } from "./ui/HUD";
import { StartScreen } from "./ui/StartScreen";
import { PauseScreen } from "./ui/PauseScreen";
import { GameOverScreen } from "./ui/GameOverScreen";
import { TouchControls } from "./ui/TouchControls";
import { useGameStore } from "./game/useGameStore";

export default function App() {
  const phase = useGameStore((s) => s.phase);
  return (
    <div className="app">
      <Game />
      {(phase === "playing" || phase === "paused") && <HUD />}
      {phase === "start" && <StartScreen />}
      {phase === "paused" && <PauseScreen />}
      {phase === "gameover" && <GameOverScreen />}
      <TouchControls />
    </div>
  );
}
