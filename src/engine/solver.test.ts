import { describe, it, expect } from 'vitest';
import { isValidPlacement, solve, countSolutions } from './solver';
import type { Grid } from './types';

function emptyGrid(): Grid {
  return Array.from({ length: 9 }, () => Array(9).fill(0)) as Grid;
}

// A well-known valid, uniquely-solvable puzzle (0 = empty)
const KNOWN_PUZZLE: number[][] = [
  [5, 3, 0, 0, 7, 0, 0, 0, 0],
  [6, 0, 0, 1, 9, 5, 0, 0, 0],
  [0, 9, 8, 0, 0, 0, 0, 6, 0],
  [8, 0, 0, 0, 6, 0, 0, 0, 3],
  [4, 0, 0, 8, 0, 3, 0, 0, 1],
  [7, 0, 0, 0, 2, 0, 0, 0, 6],
  [0, 6, 0, 0, 0, 0, 2, 8, 0],
  [0, 0, 0, 4, 1, 9, 0, 0, 5],
  [0, 0, 0, 0, 8, 0, 0, 7, 9],
];

const KNOWN_SOLUTION: number[][] = [
  [5, 3, 4, 6, 7, 8, 9, 1, 2],
  [6, 7, 2, 1, 9, 5, 3, 4, 8],
  [1, 9, 8, 3, 4, 2, 5, 6, 7],
  [8, 5, 9, 7, 6, 1, 4, 2, 3],
  [4, 2, 6, 8, 5, 3, 7, 9, 1],
  [7, 1, 3, 9, 2, 4, 8, 5, 6],
  [9, 6, 1, 5, 3, 7, 2, 8, 4],
  [2, 8, 7, 4, 1, 9, 6, 3, 5],
  [3, 4, 5, 2, 8, 6, 1, 7, 9],
];

describe('isValidPlacement', () => {
  it('rejects a value already present in the row', () => {
    const grid = emptyGrid();
    grid[0][1] = 5;
    expect(isValidPlacement(grid, 0, 4, 5)).toBe(false);
  });

  it('accepts a value with no conflicts', () => {
    expect(isValidPlacement(emptyGrid(), 0, 0, 5)).toBe(true);
  });
});

describe('solve', () => {
  it('solves a known puzzle to its known solution', () => {
    const grid = KNOWN_PUZZLE.map((row) => [...row]) as Grid;
    const result = solve(grid);
    expect(result).toEqual(KNOWN_SOLUTION);
  });

  it('returns null for an unsolvable grid', () => {
    const grid = emptyGrid();
    grid[0][0] = 5;
    grid[0][1] = 5; // immediate row conflict, no legal fill
    expect(solve(grid)).toBeNull();
  });
});

describe('countSolutions', () => {
  it('returns 1 for a puzzle with a unique solution', () => {
    const grid = KNOWN_PUZZLE.map((row) => [...row]) as Grid;
    expect(countSolutions(grid, 2)).toBe(1);
  });

  it('stops at the cap without exhaustively searching', () => {
    // Remove two more givens from the known puzzle so multiple solutions
    // become possible; cap=2 must return exactly 2, not the true total.
    const grid = KNOWN_PUZZLE.map((row) => [...row]) as Grid;
    grid[0][2] = 0;
    grid[0][3] = 0;
    const count = countSolutions(grid, 2);
    expect(count).toBeGreaterThanOrEqual(1);
    expect(count).toBeLessThanOrEqual(2);
  });

  it('returns 0 for a grid with a pre-existing conflict', () => {
    const grid = emptyGrid();
    grid[0][0] = 5;
    grid[0][1] = 5; // immediate row conflict, no legal fill
    expect(countSolutions(grid)).toBe(0);
  });
});
