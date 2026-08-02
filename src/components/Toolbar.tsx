import { useGameStore } from '../state/gameStore';

interface ToolbarProps {
  onNewGame: () => void;
}

export function Toolbar({ onNewGame }: ToolbarProps) {
  const undo = useGameStore((s) => s.undo);
  const redo = useGameStore((s) => s.redo);
  const hint = useGameStore((s) => s.hint);
  const notesMode = useGameStore((s) => s.notesMode);
  const toggleNotesMode = useGameStore((s) => s.toggleNotesMode);
  const fillNotes = useGameStore((s) => s.fillNotes);
  const paused = useGameStore((s) => s.paused);
  const togglePause = useGameStore((s) => s.togglePause);

  return (
    <div className="toolbar">
      <button type="button" onClick={() => undo()}>
        Undo
      </button>
      <button type="button" onClick={() => redo()}>
        Redo
      </button>
      <button
        type="button"
        aria-pressed={notesMode}
        onClick={() => toggleNotesMode()}
      >
        Notes {notesMode ? 'On' : 'Off'}
      </button>
      <button type="button" onClick={() => hint()}>
        Hint
      </button>
      <button type="button" data-testid="fill-notes" onClick={() => fillNotes()}>
        Fill Notes
      </button>
      <button type="button" onClick={() => togglePause()}>
        {paused ? 'Resume' : 'Pause'}
      </button>
      <button type="button" onClick={onNewGame}>
        New Game
      </button>
    </div>
  );
}
