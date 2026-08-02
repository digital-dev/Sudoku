import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import App from './App';
import { useGameStore } from './state/gameStore';
import type { SavedGame } from '../electron/store';

function installSudokuAPI(loadGameResult: SavedGame | null = null) {
  const api = {
    loadGame: vi.fn().mockResolvedValue(loadGameResult),
    saveGame: vi.fn().mockResolvedValue(undefined),
    clearGame: vi.fn().mockResolvedValue(undefined),
    loadSettings: vi.fn().mockResolvedValue({ theme: 'light' as const }),
    saveSettings: vi.fn().mockResolvedValue(undefined),
  };
  window.sudokuAPI = api;
  return api;
}

beforeEach(() => {
  // Reset the store to its pristine initial shape before each test, mirroring
  // what happens on a fresh app launch before any game exists.
  useGameStore.setState({
    givens: Array.from({ length: 9 }, () => Array(9).fill(0)),
    solution: Array.from({ length: 9 }, () => Array(9).fill(0)),
    grid: Array.from({ length: 9 }, () => Array(9).fill(0)),
    notes: Array.from({ length: 9 }, () => Array.from({ length: 9 }, () => new Set<number>())),
    difficulty: 'easy',
    selected: null,
    notesMode: false,
    elapsedSeconds: 0,
    paused: false,
    history: [],
    future: [],
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('App', () => {
  it('renders without throwing when the store is in its pristine initial state (regression for C1)', async () => {
    installSudokuAPI(null);

    render(<App />);

    await waitFor(() => {
      expect(screen.getByTestId('difficulty-modal')).toBeInTheDocument();
    });
  });

  it('resumes a saved game when loadGame() resolves with a valid save', async () => {
    useGameStore.getState().newGame('easy');
    const { givens, solution, grid } = useGameStore.getState();
    const saved: SavedGame = {
      givens,
      solution,
      grid,
      notes: Array.from({ length: 9 }, () => Array.from({ length: 9 }, () => [])),
      difficulty: 'easy',
      elapsedSeconds: 12,
    };

    installSudokuAPI(saved);

    render(<App />);

    await waitFor(() => {
      expect(screen.queryByTestId('difficulty-modal')).toBeNull();
    });
    expect(screen.getAllByTestId(/^cell-/)).toHaveLength(81);
  });

  it('does not save again after clearGame fires on win (regression for I1)', async () => {
    useGameStore.getState().newGame('easy');
    const { givens, solution, grid } = useGameStore.getState();
    const saved: SavedGame = {
      givens,
      solution,
      grid,
      notes: Array.from({ length: 9 }, () => Array.from({ length: 9 }, () => [])),
      difficulty: 'easy',
      elapsedSeconds: 5,
    };

    const api = installSudokuAPI(saved);

    vi.useFakeTimers({ shouldAdvanceTime: true });

    render(<App />);

    await vi.waitFor(() => {
      expect(screen.queryByTestId('difficulty-modal')).toBeNull();
    });

    api.saveGame.mockClear();

    // Drive the store to a won state, as WinOverlay.test.tsx does.
    useGameStore.setState({
      grid: solution.map((row) => [...row]) as typeof solution,
    });

    // Advance well past the 500ms autosave debounce and a couple of timer ticks.
    await vi.advanceTimersByTimeAsync(3000);

    expect(api.clearGame).toHaveBeenCalled();
    expect(api.saveGame).not.toHaveBeenCalled();
  });

  describe('keyboard shortcuts', () => {
    async function renderReadyGame() {
      installSudokuAPI(null);
      render(<App />);
      await waitFor(() => {
        expect(screen.getByTestId('difficulty-modal')).toBeInTheDocument();
      });
      fireEvent.click(screen.getByText('Easy'));
      await waitFor(() => {
        expect(screen.getAllByTestId(/^cell-/)).toHaveLength(81);
      });
    }

    it('undoes and redoes with U and R', async () => {
      await renderReadyGame();
      const { givens } = useGameStore.getState();
      let emptyPos: [number, number] | null = null;
      for (let r = 0; r < 9 && !emptyPos; r++) {
        for (let c = 0; c < 9; c++) {
          if (givens[r][c] === 0) {
            emptyPos = [r, c];
            break;
          }
        }
      }
      const [r, c] = emptyPos!;
      useGameStore.getState().selectCell(r, c);
      useGameStore.getState().enterDigit(5);
      expect(useGameStore.getState().grid[r][c]).toBe(5);

      fireEvent.keyDown(window, { key: 'u' });
      expect(useGameStore.getState().grid[r][c]).toBe(0);

      fireEvent.keyDown(window, { key: 'r' });
      expect(useGameStore.getState().grid[r][c]).toBe(5);
    });

    it('fills a hint with H', async () => {
      await renderReadyGame();
      const { givens, solution } = useGameStore.getState();
      let emptyPos: [number, number] | null = null;
      for (let r = 0; r < 9 && !emptyPos; r++) {
        for (let c = 0; c < 9; c++) {
          if (givens[r][c] === 0) {
            emptyPos = [r, c];
            break;
          }
        }
      }
      const [r, c] = emptyPos!;
      useGameStore.getState().selectCell(r, c);

      fireEvent.keyDown(window, { key: 'h' });
      expect(useGameStore.getState().grid[r][c]).toBe(solution[r][c]);
    });

    it('toggles pause with P', async () => {
      await renderReadyGame();
      expect(useGameStore.getState().paused).toBe(false);
      fireEvent.keyDown(window, { key: 'p' });
      expect(useGameStore.getState().paused).toBe(true);
      fireEvent.keyDown(window, { key: 'P' });
      expect(useGameStore.getState().paused).toBe(false);
    });

    it('toggles notes mode with N', async () => {
      await renderReadyGame();
      expect(useGameStore.getState().notesMode).toBe(false);
      fireEvent.keyDown(window, { key: 'n' });
      expect(useGameStore.getState().notesMode).toBe(true);
    });
  });
});
