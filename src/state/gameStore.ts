import { create } from 'zustand';
import type { Grid, Difficulty, CellValue } from '../engine/types';
import { generatePuzzle } from '../engine/generator';
import { isValidPlacement } from '../engine/solver';
import { findConflicts, isSolved } from '../engine/validate';

export interface HistoryEntry {
  grid: Grid;
  notes: Set<number>[][];
}

export interface SavedGameShape {
  givens: Grid;
  solution: Grid;
  grid: Grid;
  notes: number[][][];
  difficulty: Difficulty;
  elapsedSeconds: number;
}

export interface GameState {
  givens: Grid;
  solution: Grid;
  grid: Grid;
  notes: Set<number>[][];
  difficulty: Difficulty;
  selected: [number, number] | null;
  notesMode: boolean;
  elapsedSeconds: number;
  paused: boolean;
  history: HistoryEntry[];
  future: HistoryEntry[];

  newGame: (difficulty: Difficulty) => void;
  loadGame: (saved: SavedGameShape) => void;
  selectCell: (row: number, col: number) => void;
  enterDigit: (digit: number) => void;
  eraseSelected: () => void;
  toggleNotesMode: () => void;
  fillNotes: () => void;
  undo: () => void;
  redo: () => void;
  hint: () => void;
  tick: () => void;
  togglePause: () => void;
  conflicts: () => Set<string>;
  incorrectCells: () => Set<string>;
  completedDigits: () => Set<number>;
  isWon: () => boolean;
}

function emptyNotes(): Set<number>[][] {
  return Array.from({ length: 9 }, () =>
    Array.from({ length: 9 }, () => new Set<number>()),
  );
}

function emptyGrid(): Grid {
  return Array.from({ length: 9 }, () => Array(9).fill(0)) as Grid;
}

function cloneGrid(grid: Grid): Grid {
  return grid.map((row) => [...row]) as Grid;
}

function cloneNotes(notes: Set<number>[][]): Set<number>[][] {
  return notes.map((row) => row.map((cell) => new Set(cell)));
}

/** Removes `digit` from the pencil marks of every peer (same row, column, or
 * 3x3 box) of (row, col), since it's no longer a legal candidate there.
 * Mutates `notes` in place — callers must pass an already-cloned grid. */
function clearNoteFromPeers(notes: Set<number>[][], row: number, col: number, digit: number): void {
  const boxRow = Math.floor(row / 3) * 3;
  const boxCol = Math.floor(col / 3) * 3;
  for (let i = 0; i < 9; i++) {
    notes[row][i].delete(digit);
    notes[i][col].delete(digit);
  }
  for (let dr = 0; dr < 3; dr++) {
    for (let dc = 0; dc < 3; dc++) {
      notes[boxRow + dr][boxCol + dc].delete(digit);
    }
  }
}

export const useGameStore = create<GameState>((set, get) => ({
  givens: emptyGrid(),
  solution: emptyGrid(),
  grid: emptyGrid(),
  notes: emptyNotes(),
  difficulty: 'easy',
  selected: null,
  notesMode: false,
  elapsedSeconds: 0,
  paused: false,
  history: [],
  future: [],

  newGame: (difficulty) => {
    const puzzle = generatePuzzle(difficulty);
    set({
      givens: puzzle.givens,
      solution: puzzle.solution,
      grid: cloneGrid(puzzle.givens),
      notes: emptyNotes(),
      difficulty,
      selected: null,
      notesMode: false,
      elapsedSeconds: 0,
      paused: false,
      history: [],
      future: [],
    });
  },

  loadGame: (saved) => {
    set({
      givens: saved.givens,
      solution: saved.solution,
      grid: saved.grid,
      notes: saved.notes.map((row) => row.map((digits) => new Set(digits))),
      difficulty: saved.difficulty,
      selected: null,
      notesMode: false,
      elapsedSeconds: saved.elapsedSeconds,
      paused: false,
      history: [],
      future: [],
    });
  },

  selectCell: (row, col) => set({ selected: [row, col] }),

  enterDigit: (digit) => {
    const { selected, givens, grid, notes, notesMode, history } = get();
    if (!selected) return;
    const [row, col] = selected;
    if (givens[row][col] !== 0) return;

    const snapshot: HistoryEntry = { grid: cloneGrid(grid), notes: cloneNotes(notes) };

    if (notesMode) {
      const newNotes = cloneNotes(notes);
      const cellNotes = newNotes[row][col];
      if (cellNotes.has(digit)) cellNotes.delete(digit);
      else cellNotes.add(digit);
      set({ notes: newNotes, history: [...history, snapshot], future: [] });
    } else {
      const newGrid = cloneGrid(grid);
      newGrid[row][col] = digit as CellValue;
      const newNotes = cloneNotes(notes);
      newNotes[row][col] = new Set();
      clearNoteFromPeers(newNotes, row, col, digit);
      set({ grid: newGrid, notes: newNotes, history: [...history, snapshot], future: [] });
    }
  },

  eraseSelected: () => {
    const { selected, givens, grid, notes, history } = get();
    if (!selected) return;
    const [row, col] = selected;
    if (givens[row][col] !== 0) return;
    const snapshot: HistoryEntry = { grid: cloneGrid(grid), notes: cloneNotes(notes) };
    const newGrid = cloneGrid(grid);
    newGrid[row][col] = 0;
    const newNotes = cloneNotes(notes);
    newNotes[row][col] = new Set();
    set({ grid: newGrid, notes: newNotes, history: [...history, snapshot], future: [] });
  },

  toggleNotesMode: () => set((state) => ({ notesMode: !state.notesMode })),

  fillNotes: () => {
    const { grid, notes, history } = get();
    const snapshot: HistoryEntry = { grid: cloneGrid(grid), notes: cloneNotes(notes) };
    const newNotes = cloneNotes(notes);
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (grid[r][c] !== 0) continue;
        const candidates = new Set<number>();
        for (let digit = 1; digit <= 9; digit++) {
          if (isValidPlacement(grid, r, c, digit)) candidates.add(digit);
        }
        newNotes[r][c] = candidates;
      }
    }
    set({ notes: newNotes, history: [...history, snapshot], future: [] });
  },

  undo: () => {
    const { history, grid, notes, future } = get();
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    const currentSnapshot: HistoryEntry = { grid: cloneGrid(grid), notes: cloneNotes(notes) };
    set({
      grid: prev.grid,
      notes: prev.notes,
      history: history.slice(0, -1),
      future: [...future, currentSnapshot],
    });
  },

  redo: () => {
    const { future, grid, notes, history } = get();
    if (future.length === 0) return;
    const next = future[future.length - 1];
    const currentSnapshot: HistoryEntry = { grid: cloneGrid(grid), notes: cloneNotes(notes) };
    set({
      grid: next.grid,
      notes: next.notes,
      future: future.slice(0, -1),
      history: [...history, currentSnapshot],
    });
  },

  hint: () => {
    const { selected, givens, grid, solution, notes, history } = get();
    if (!selected) return;
    const [row, col] = selected;
    if (givens[row][col] !== 0) return;
    const snapshot: HistoryEntry = { grid: cloneGrid(grid), notes: cloneNotes(notes) };
    const newGrid = cloneGrid(grid);
    const digit = solution[row][col];
    newGrid[row][col] = digit;
    const newNotes = cloneNotes(notes);
    newNotes[row][col] = new Set();
    clearNoteFromPeers(newNotes, row, col, digit);
    set({ grid: newGrid, notes: newNotes, history: [...history, snapshot], future: [] });
  },

  tick: () =>
    set((state) => (state.paused ? state : { elapsedSeconds: state.elapsedSeconds + 1 })),

  togglePause: () => set((state) => ({ paused: !state.paused })),

  conflicts: () => findConflicts(get().grid),

  incorrectCells: () => {
    const { grid, givens, solution } = get();
    const incorrect = new Set<string>();
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (givens[r][c] === 0 && grid[r][c] !== 0 && grid[r][c] !== solution[r][c]) {
          incorrect.add(`${r},${c}`);
        }
      }
    }
    return incorrect;
  },

  completedDigits: () => {
    const { grid, solution } = get();
    const counts = new Array(10).fill(0);
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const value = grid[r][c];
        if (value !== 0 && value === solution[r][c]) counts[value]++;
      }
    }
    const complete = new Set<number>();
    for (let digit = 1; digit <= 9; digit++) {
      if (counts[digit] === 9) complete.add(digit);
    }
    return complete;
  },

  isWon: () => isSolved(get().grid),
}));
