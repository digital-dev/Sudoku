import { useGameStore } from '../state/gameStore';

interface WinOverlayProps {
  onNewGame: () => void;
}

function formatTime(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, '0');
  const seconds = (totalSeconds % 60).toString().padStart(2, '0');
  return `${minutes}:${seconds}`;
}

export function WinOverlay({ onNewGame }: WinOverlayProps) {
  const isWon = useGameStore((s) => s.isWon());
  const elapsedSeconds = useGameStore((s) => s.elapsedSeconds);
  const difficulty = useGameStore((s) => s.difficulty);

  if (!isWon) return null;

  return (
    <div className="win-overlay" data-testid="win-overlay">
      <h2>Solved!</h2>
      <p>Difficulty: {difficulty}</p>
      <p>Time: {formatTime(elapsedSeconds)}</p>
      <button type="button" onClick={onNewGame}>
        New Game
      </button>
    </div>
  );
}
