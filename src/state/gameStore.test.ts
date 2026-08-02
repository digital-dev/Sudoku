import { describe, it, expect, beforeEach } from 'vitest';
import { useGameStore } from './gameStore';

beforeEach(() => {
  useGameStore.getState().newGame('easy');
});

describe('newGame', () => {
  it('populates a 9x9 grid matching the givens', () => {
    const { grid, givens } = useGameStore.getState();
    expect(grid).toEqual(givens);
    expect(grid.length).toBe(9);
  });
});

describe('enterDigit', () => {
  it('does nothing when no cell is selected', () => {
    const before = useGameStore.getState().grid;
    useGameStore.getState().enterDigit(5);
    expect(useGameStore.getState().grid).toEqual(before);
  });

  it('sets the value at the selected empty cell', () => {
    const { givens } = useGameStore.getState();
    const emptyPos = findEmptyCell(givens);
    useGameStore.getState().selectCell(...emptyPos);
    useGameStore.getState().enterDigit(7);
    const [r, c] = emptyPos;
    expect(useGameStore.getState().grid[r][c]).toBe(7);
  });

  it('refuses to overwrite a given cell', () => {
    const { givens } = useGameStore.getState();
    const givenPos = findGivenCell(givens);
    useGameStore.getState().selectCell(...givenPos);
    const originalValue = givens[givenPos[0]][givenPos[1]];
    useGameStore.getState().enterDigit(((originalValue % 9) + 1) as number);
    expect(useGameStore.getState().grid[givenPos[0]][givenPos[1]]).toBe(originalValue);
  });

  it('toggles a pencil-mark note instead of setting a value in notes mode', () => {
    const { givens } = useGameStore.getState();
    const emptyPos = findEmptyCell(givens);
    useGameStore.getState().selectCell(...emptyPos);
    useGameStore.getState().toggleNotesMode();
    useGameStore.getState().enterDigit(3);
    const [r, c] = emptyPos;
    expect(useGameStore.getState().grid[r][c]).toBe(0);
    expect(useGameStore.getState().notes[r][c].has(3)).toBe(true);
  });
});

describe('undo/redo', () => {
  it('reverts and reapplies the last move', () => {
    const { givens } = useGameStore.getState();
    const emptyPos = findEmptyCell(givens);
    useGameStore.getState().selectCell(...emptyPos);
    useGameStore.getState().enterDigit(4);
    const [r, c] = emptyPos;
    expect(useGameStore.getState().grid[r][c]).toBe(4);

    useGameStore.getState().undo();
    expect(useGameStore.getState().grid[r][c]).toBe(0);

    useGameStore.getState().redo();
    expect(useGameStore.getState().grid[r][c]).toBe(4);
  });
});

describe('hint', () => {
  it('fills the selected cell with the solution value', () => {
    const { givens, solution } = useGameStore.getState();
    const emptyPos = findEmptyCell(givens);
    useGameStore.getState().selectCell(...emptyPos);
    useGameStore.getState().hint();
    const [r, c] = emptyPos;
    expect(useGameStore.getState().grid[r][c]).toBe(solution[r][c]);
  });
});

describe('conflicts and isWon', () => {
  it('reports a conflict when two equal values share a row', () => {
    const { grid } = useGameStore.getState();
    const rowIdx = grid.findIndex((row) => row.filter((v) => v === 0).length >= 2);
    const emptyCols = grid[rowIdx]
      .map((v, i) => (v === 0 ? i : -1))
      .filter((i) => i !== -1);

    useGameStore.getState().selectCell(rowIdx, emptyCols[0]);
    useGameStore.getState().enterDigit(9);
    useGameStore.getState().selectCell(rowIdx, emptyCols[1]);
    useGameStore.getState().enterDigit(9);

    const conflicts = useGameStore.getState().conflicts();
    expect(conflicts.has(`${rowIdx},${emptyCols[0]}`)).toBe(true);
  });

  it('is not won on a fresh game', () => {
    expect(useGameStore.getState().isWon()).toBe(false);
  });
});

function findEmptyCell(grid: number[][]): [number, number] {
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (grid[r][c] === 0) return [r, c];
    }
  }
  throw new Error('no empty cell found');
}

function findGivenCell(grid: number[][]): [number, number] {
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (grid[r][c] !== 0) return [r, c];
    }
  }
  throw new Error('no given cell found');
}
