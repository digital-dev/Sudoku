import type { Difficulty } from '../engine/types';

interface DifficultyModalProps {
  onSelect: (difficulty: Difficulty) => void;
}

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard', 'expert', 'extreme'];

export function DifficultyModal({ onSelect }: DifficultyModalProps) {
  return (
    <div className="difficulty-modal" data-testid="difficulty-modal">
      <h2>Choose difficulty</h2>
      {DIFFICULTIES.map((difficulty) => (
        <button key={difficulty} type="button" onClick={() => onSelect(difficulty)}>
          {difficulty[0].toUpperCase() + difficulty.slice(1)}
        </button>
      ))}
    </div>
  );
}
