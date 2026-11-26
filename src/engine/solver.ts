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

  // Bitmask of digits already used in each row, column, and box.
  const rows = new Array<number>(9).fill(0);
  const cols = new Array<number>(9).fill(0);
  const boxes = new Array<number>(9).fill(0);
  const work: number[][] = grid.map((row) => [...row]);
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const v = work[r][c];
      if (v !== 0) {
        const bit = 1 << v;
        rows[r] |= bit;
        cols[c] |= bit;
        boxes[Math.floor(r / 3) * 3 + Math.floor(c / 3)] |= bit;
      }
    }
  }

  const popcount = (n: number) => {
    let bits = 0;
    while (n) {
      n &= n - 1;
      bits++;
    }
    return bits;
  };

  let count = 0;

  // Always branch on the empty cell with the fewest candidates (MRV); this
  // keeps the search tiny even for very sparse puzzles.
  function backtrack(): boolean {
    let bestRow = -1;
    let bestCol = -1;
    let bestMask = 0;
    let bestCandidates = 10;
    for (let r = 0; r < 9 && bestCandidates > 1; r++) {
      for (let c = 0; c < 9; c++) {
        if (work[r][c] !== 0) continue;
        const used = rows[r] | cols[c] | boxes[Math.floor(r / 3) * 3 + Math.floor(c / 3)];
        const mask = ~used & 0x3fe;
        const n = popcount(mask);
        if (n < bestCandidates) {
          bestCandidates = n;
          bestRow = r;
          bestCol = c;
          bestMask = mask;
          if (n <= 1) break;
        }
      }
    }

    if (bestRow === -1) {
      count++;
      return count >= cap;
    }
    if (bestCandidates === 0) return false;

    const box = Math.floor(bestRow / 3) * 3 + Math.floor(bestCol / 3);
    for (let val = 1; val <= 9; val++) {
      const bit = 1 << val;
      if (!(bestMask & bit)) continue;
      work[bestRow][bestCol] = val;
      rows[bestRow] |= bit;
      cols[bestCol] |= bit;
      boxes[box] |= bit;
      const done = backtrack();
      work[bestRow][bestCol] = 0;
      rows[bestRow] &= ~bit;
      cols[bestCol] &= ~bit;
      boxes[box] &= ~bit;
      if (done) return true;
    }
    return false;
  }

  backtrack();
  return count;
}
