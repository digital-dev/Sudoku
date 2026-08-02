import type { Grid, Difficulty, Puzzle } from './types';
import { isValidPlacement, countSolutions } from './solver';

function emptyGrid(): Grid {
  return Array.from({ length: 9 }, () => Array(9).fill(0)) as Grid;
}

function shuffledDigits(): number[] {
  const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  for (let i = digits.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [digits[i], digits[j]] = [digits[j], digits[i]];
  }
  return digits;
}

function fillGrid(grid: Grid): boolean {
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 9; col++) {
      if (grid[row][col] === 0) {
        for (const val of shuffledDigits()) {
          if (isValidPlacement(grid, row, col, val)) {
            grid[row][col] = val as Grid[number][number];
            if (fillGrid(grid)) return true;
            grid[row][col] = 0;
          }
        }
        return false;
      }
    }
  }
  return true;
}

export function generateSolution(): Grid {
  const grid = emptyGrid();
  fillGrid(grid);
  return grid;
}

const CLUE_TARGETS: Record<Difficulty, number> = {
  easy: 42,
  medium: 33,
  hard: 27,
  expert: 23,
};

export function generatePuzzle(difficulty: Difficulty): Puzzle {
  const solution = generateSolution();
  const givens = solution.map((row) => [...row]) as Grid;
  const cellsToRemove = 81 - CLUE_TARGETS[difficulty];

  const positions: Array<[number, number]> = [];
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) positions.push([r, c]);
  }
  for (let i = positions.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [positions[i], positions[j]] = [positions[j], positions[i]];
  }

  let removed = 0;
  for (const [r, c] of positions) {
    if (removed >= cellsToRemove) break;
    const backup = givens[r][c];
    givens[r][c] = 0;
    const solutions = countSolutions(givens, 2);
    if (solutions !== 1) {
      givens[r][c] = backup;
    } else {
      removed++;
    }
  }

  return { givens, solution, difficulty };
}
