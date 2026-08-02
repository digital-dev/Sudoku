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

export default function App() {
  const [launchState, setLaunchState] = useState<LaunchState>('loading');
  const grid = useGameStore((s) => s.grid);
  const notes = useGameStore((s) => s.notes);
  const difficulty = useGameStore((s) => s.difficulty);
  const elapsedSeconds = useGameStore((s) => s.elapsedSeconds);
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
  const saveTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  useEffect(() => {
    window.sudokuAPI.loadSettings().then((settings) => setTheme(settings.theme));
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    window.sudokuAPI.loadGame().then((saved) => {
      if (saved) {
        // electron-store persists plain number arrays; the values are always
        // valid CellValue digits (0-9) written by saveGame below, so this
        // narrowing cast is safe.
        loadGame(saved as unknown as SavedGameShape);
        setLaunchState('ready');
      } else {
        setLaunchState('need-difficulty');
      }
    });
  }, [loadGame]);

  useEffect(() => {
    if (launchState !== 'ready') return;
    if (saveTimeout.current) clearTimeout(saveTimeout.current);
    saveTimeout.current = setTimeout(() => {
      window.sudokuAPI.saveGame({
        givens,
        solution,
        grid,
        notes: notes.map((row) => row.map((cell) => [...cell])),
        difficulty,
        elapsedSeconds,
      });
    }, 500);
    return () => {
      if (saveTimeout.current) clearTimeout(saveTimeout.current);
    };
  }, [launchState, grid, notes, difficulty, elapsedSeconds, givens, solution]);

  useEffect(() => {
    if (isWon && launchState === 'ready') {
      window.sudokuAPI.clearGame();
    }
  }, [isWon, launchState]);

  useEffect(() => {
    if (launchState !== 'ready') return;

    function handleKeyDown(event: KeyboardEvent) {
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
      if (event.key === 'n' || event.key === 'N') {
        toggleNotesMode();
        return;
      }
      if (event.key === 'ArrowUp') selectCell(Math.max(0, row - 1), col);
      if (event.key === 'ArrowDown') selectCell(Math.min(8, row + 1), col);
      if (event.key === 'ArrowLeft') selectCell(row, Math.max(0, col - 1));
      if (event.key === 'ArrowRight') selectCell(row, Math.min(8, col + 1));
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [launchState, selected, selectCell, enterDigit, eraseSelected, toggleNotesMode]);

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
