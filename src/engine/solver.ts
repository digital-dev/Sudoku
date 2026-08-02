import type { Grid } from './types';
import { findConflicts } from './validate';

function findEmpty(grid: Grid): [number, number] | null {
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (grid[r][c] === 0) return [r, c];
    }
  }
  return null;
}

export function isValidPlacement(grid: Grid, row: number, col: number, val: number): boolean {
  for (let i = 0; i < 9; i++) {
    if (grid[row][i] === val) return false;
    if (grid[i][col] === val) return false;
  }
  const br = Math.floor(row / 3) * 3;
  const bc = Math.floor(col / 3) * 3;
  for (let dr = 0; dr < 3; dr++) {
    for (let dc = 0; dc < 3; dc++) {
      if (grid[br + dr][bc + dc] === val) return false;
    }
  }
  return true;
}

export function solve(grid: Grid): Grid | null {
  if (findConflicts(grid).size > 0) return null;

  function backtrack(): Grid | null {
    const empty = findEmpty(grid);
    if (!empty) return grid.map((row) => [...row]) as Grid;
    const [row, col] = empty;
    for (let val = 1; val <= 9; val++) {
      if (isValidPlacement(grid, row, col, val)) {
        grid[row][col] = val as Grid[number][number];
        const result = backtrack();
        if (result) return result;
        grid[row][col] = 0;
      }
    }
    return null;
  }

  return backtrack();
}

export function countSolutions(grid: Grid, cap = 2): number {
  if (findConflicts(grid).size > 0) return 0;
  let count = 0;
  const work = grid.map((row) => [...row]) as Grid;

  function backtrack(): boolean {
    const empty = findEmpty(work);
    if (!empty) {
      count++;
      return count >= cap;
    }
    const [row, col] = empty;
    for (let val = 1; val <= 9; val++) {
      if (isValidPlacement(work, row, col, val)) {
        work[row][col] = val as Grid[number][number];
        if (backtrack()) {
          work[row][col] = 0;
          return true;
        }
        work[row][col] = 0;
      }
    }
    return false;
  }

  backtrack();
  return count;
}
