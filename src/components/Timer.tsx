import { useEffect } from 'react';
import { useGameStore } from '../state/gameStore';

function formatTime(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, '0');
  const seconds = (totalSeconds % 60).toString().padStart(2, '0');
  return `${minutes}:${seconds}`;
}

export function Timer() {
  const elapsedSeconds = useGameStore((s) => s.elapsedSeconds);
  const paused = useGameStore((s) => s.paused);
  const isWon = useGameStore((s) => s.isWon());
  const tick = useGameStore((s) => s.tick);

  useEffect(() => {
    if (paused || isWon) return;
    const interval = setInterval(() => tick(), 1000);
    return () => clearInterval(interval);
  }, [paused, isWon, tick]);

  return <div className="timer">{formatTime(elapsedSeconds)}</div>;
}
