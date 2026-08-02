import type { Grid, CellValue } from './types';

export function findConflicts(grid: Grid): Set<string> {
  const conflicts = new Set<string>();

  if (grid.length !== 9 || grid.some((row) => row.length !== 9)) {
    return conflicts;
  }

  for (let r = 0; r < 9; r++) {
    const seen = new Map<CellValue, number[]>();
    for (let c = 0; c < 9; c++) {
      const v = grid[r][c];
      if (v === 0) continue;
      seen.set(v, [...(seen.get(v) ?? []), c]);
    }
    for (const cols of seen.values()) {
      if (cols.length > 1) cols.forEach((c) => conflicts.add(`${r},${c}`));
    }
  }

  for (let c = 0; c < 9; c++) {
    const seen = new Map<CellValue, number[]>();
    for (let r = 0; r < 9; r++) {
      const v = grid[r][c];
      if (v === 0) continue;
      seen.set(v, [...(seen.get(v) ?? []), r]);
    }
    for (const rows of seen.values()) {
      if (rows.length > 1) rows.forEach((r) => conflicts.add(`${r},${c}`));
    }
  }

  for (let br = 0; br < 3; br++) {
    for (let bc = 0; bc < 3; bc++) {
      const seen = new Map<CellValue, Array<[number, number]>>();
      for (let dr = 0; dr < 3; dr++) {
        for (let dc = 0; dc < 3; dc++) {
          const r = br * 3 + dr;
          const c = bc * 3 + dc;
          const v = grid[r][c];
          if (v === 0) continue;
          seen.set(v, [...(seen.get(v) ?? []), [r, c]]);
        }
      }
      for (const cells of seen.values()) {
        if (cells.length > 1) cells.forEach(([r, c]) => conflicts.add(`${r},${c}`));
      }
    }
  }

  return conflicts;
}

export function isComplete(grid: Grid): boolean {
  return grid.length === 9 && grid.every((row) => row.length === 9 && row.every((v) => v !== 0));
}

export function isSolved(grid: Grid): boolean {
  return isComplete(grid) && findConflicts(grid).size === 0;
}
