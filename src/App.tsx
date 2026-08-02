import { useEffect, useRef, useState } from 'react';
import { Board } from './components/Board';
import { NumberPad } from './components/NumberPad';
import { Toolbar } from './components/Toolbar';
import { Timer } from './components/Timer';
import { WinOverlay } from './components/WinOverlay';
import { DifficultyModal } from './components/DifficultyModal';
import { ThemeToggle } from './components/ThemeToggle';
import { useGameStore } from './state/gameStore';
import type { Difficulty } from './engine/types';
import type { SavedGameShape } from './state/gameStore';

type LaunchState = 'loading' | 'need-difficulty' | 'ready';

function isGrid9x9(value: unknown): value is number[][] {
  return (
    Array.isArray(value) &&
    value.length === 9 &&
    value.every((row) => Array.isArray(row) && row.length === 9)
  );
}

function isValidSavedGame(saved: unknown): saved is SavedGameShape {
  if (!saved || typeof saved !== 'object') return false;
  const candidate = saved as Record<string, unknown>;
  if (!isGrid9x9(candidate.grid)) return false;
  if (!isGrid9x9(candidate.givens)) return false;
  if (!isGrid9x9(candidate.solution)) return false;
  if (
    !Array.isArray(candidate.notes) ||
    candidate.notes.length !== 9 ||
    !candidate.notes.every(
      (row) => Array.isArray(row) && row.length === 9 && row.every((cell) => Array.isArray(cell)),
    )
  ) {
    return false;
  }
  return true;
}

export default function App() {
  const [launchState, setLaunchState] = useState<LaunchState>('loading');
  const grid = useGameStore((s) => s.grid);
  const notes = useGameStore((s) => s.notes);
  const difficulty = useGameStore((s) => s.difficulty);
  const givens = useGameStore((s) => s.givens);
  const solution = useGameStore((s) => s.solution);
  const isWon = useGameStore((s) => s.isWon());
  const newGame = useGameStore((s) => s.newGame);
  const loadGame = useGameStore((s) => s.loadGame);
  const selected = useGameStore((s) => s.selected);
  const selectCell = useGameStore((s) => s.selectCell);
  const enterDigit = useGameStore((s) => s.enterDigit);
  const eraseSelected = useGameStore((s) => s.eraseSelected);
  const toggleNotesMode = useGameStore((s) => s.toggleNotesMode);
  const undo = useGameStore((s) => s.undo);
  const redo = useGameStore((s) => s.redo);
  const hint = useGameStore((s) => s.hint);
  const togglePause = useGameStore((s) => s.togglePause);
  const saveTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  useEffect(() => {
    window.sudokuAPI.loadSettings().then((settings) => setTheme(settings.theme));
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    window.sudokuAPI
      .loadGame()
      .then((saved) => {
        if (saved && isValidSavedGame(saved)) {
          // electron-store persists plain number arrays; the values are always
          // valid CellValue digits (0-9) written by saveGame below, so this
          // narrowing cast is safe once the structural shape check above passes.
          loadGame(saved as unknown as SavedGameShape);
          setLaunchState('ready');
        } else if (saved) {
          console.warn('Discarding malformed saved game.');
          window.sudokuAPI.clearGame();
          setLaunchState('need-difficulty');
        } else {
          setLaunchState('need-difficulty');
        }
      })
      .catch(() => setLaunchState('need-difficulty'));
  }, [loadGame]);

  useEffect(() => {
    if (launchState !== 'ready') return;
    if (isWon) return;
    if (saveTimeout.current) clearTimeout(saveTimeout.current);
    saveTimeout.current = setTimeout(() => {
      window.sudokuAPI.saveGame({
        givens,
        solution,
        grid,
        notes: notes.map((row) => row.map((cell) => [...cell])),
        difficulty,
        elapsedSeconds: useGameStore.getState().elapsedSeconds,
      });
    }, 500);
    return () => {
      if (saveTimeout.current) clearTimeout(saveTimeout.current);
    };
  }, [launchState, isWon, grid, notes, difficulty, givens, solution]);

  useEffect(() => {
    if (isWon && launchState === 'ready') {
      window.sudokuAPI.clearGame();
    }
  }, [isWon, launchState]);

  useEffect(() => {
    if (launchState !== 'ready') return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'u' || event.key === 'U') {
        undo();
        return;
      }
      if (event.key === 'r' || event.key === 'R') {
        redo();
        return;
      }
      if (event.key === 'n' || event.key === 'N') {
        toggleNotesMode();
        return;
      }
      if (event.key === 'h' || event.key === 'H') {
        hint();
        return;
      }
      if (event.key === 'p' || event.key === 'P') {
        togglePause();
        return;
      }

      if (!selected) return;
      const [row, col] = selected;

      if (event.key >= '1' && event.key <= '9') {
        enterDigit(Number(event.key));
        return;
      }
      if (event.key === 'Backspace' || event.key === 'Delete') {
        eraseSelected();
        return;
      }
      if (event.key === 'ArrowUp') selectCell(Math.max(0, row - 1), col);
      if (event.key === 'ArrowDown') selectCell(Math.min(8, row + 1), col);
      if (event.key === 'ArrowLeft') selectCell(row, Math.max(0, col - 1));
      if (event.key === 'ArrowRight') selectCell(row, Math.min(8, col + 1));
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    launchState,
    selected,
    selectCell,
    enterDigit,
    eraseSelected,
    toggleNotesMode,
    undo,
    redo,
    hint,
    togglePause,
  ]);

  function handleNewGame(chosenDifficulty: Difficulty) {
    newGame(chosenDifficulty);
    useGameStore.getState().selectCell(0, 0);
    setLaunchState('ready');
  }

  function handleToggleTheme() {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    window.sudokuAPI.saveSettings({ theme: next });
  }

  if (launchState === 'loading') {
    return <div className="app-loading">Loading…</div>;
  }

  if (launchState === 'need-difficulty') {
    return <DifficultyModal onSelect={handleNewGame} />;
  }

  return (
    <div className="app">
      <Timer />
      <ThemeToggle theme={theme} onToggle={handleToggleTheme} />
      <Board />
      <NumberPad />
      <Toolbar onNewGame={() => setLaunchState('need-difficulty')} />
      <WinOverlay onNewGame={() => setLaunchState('need-difficulty')} />
    </div>
  );
}
