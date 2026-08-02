import { useGameStore } from '../state/gameStore';

interface CellProps {
  row: number;
  col: number;
}

export function Cell({ row, col }: CellProps) {
  const value = useGameStore((s) => s.grid[row][col]);
  const isGiven = useGameStore((s) => s.givens[row][col] !== 0);
  const notes = useGameStore((s) => s.notes[row][col]);
  const isSelected = useGameStore(
    (s) => s.selected?.[0] === row && s.selected?.[1] === col,
  );
  const hasConflict = useGameStore((s) => s.conflicts().has(`${row},${col}`));
  const selectCell = useGameStore((s) => s.selectCell);

  const classes = [
    'cell',
    isGiven ? 'cell--given' : 'cell--user',
    isSelected ? 'cell--selected' : '',
    hasConflict ? 'cell--conflict' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      type="button"
      data-testid={`cell-${row}-${col}`}
      className={classes}
      onClick={() => selectCell(row, col)}
    >
      {value !== 0 ? (
        value
      ) : notes.size > 0 ? (
        <span className="cell__notes">
          {[...notes].sort((a, b) => a - b).join(' ')}
        </span>
      ) : null}
    </button>
  );
}
