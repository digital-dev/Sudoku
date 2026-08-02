import { describe, it, expect } from 'vitest';
import { findConflicts, isComplete, isSolved } from './validate';
import type { Grid } from './types';

function emptyGrid(): Grid {
  return Array.from({ length: 9 }, () => Array(9).fill(0)) as Grid;
}

describe('findConflicts', () => {
  it('flags duplicate values in the same row', () => {
    const grid = emptyGrid();
    grid[0][0] = 5;
    grid[0][3] = 5;
    const conflicts = findConflicts(grid);
    expect(conflicts.has('0,0')).toBe(true);
    expect(conflicts.has('0,3')).toBe(true);
    expect(conflicts.size).toBe(2);
  });

  it('flags duplicate values in the same column', () => {
    const grid = emptyGrid();
    grid[1][2] = 7;
    grid[6][2] = 7;
    const conflicts = findConflicts(grid);
    expect(conflicts.has('1,2')).toBe(true);
    expect(conflicts.has('6,2')).toBe(true);
  });

  it('flags duplicate values in the same 3x3 box', () => {
    const grid = emptyGrid();
    grid[0][0] = 9;
    grid[2][2] = 9;
    const conflicts = findConflicts(grid);
    expect(conflicts.has('0,0')).toBe(true);
    expect(conflicts.has('2,2')).toBe(true);
  });

  it('returns empty set for a grid with no duplicates', () => {
    const grid = emptyGrid();
    grid[0][0] = 1;
    grid[0][1] = 2;
    expect(findConflicts(grid).size).toBe(0);
  });
});

describe('isComplete', () => {
  it('is false when any cell is 0', () => {
    expect(isComplete(emptyGrid())).toBe(false);
  });

  it('does not throw and returns false for a malformed/empty grid', () => {
    expect(() => isComplete([] as unknown as Grid)).not.toThrow();
    expect(isComplete([] as unknown as Grid)).toBe(false);
  });
});

describe('findConflicts with malformed grid', () => {
  it('does not throw and returns an empty set for an empty grid', () => {
    expect(() => findConflicts([] as unknown as Grid)).not.toThrow();
    expect(findConflicts([] as unknown as Grid).size).toBe(0);
  });
});

describe('isSolved', () => {
  it('is false for a complete grid with conflicts', () => {
    const grid = emptyGrid().map((row) => row.map(() => 1)) as Grid;
    expect(isSolved(grid)).toBe(false);
  });
});
