import type { Grid, Difficulty, Puzzle } from './types';
import { isValidPlacement, countSolutions } from './solver';
import { findConflicts, isComplete } from './validate';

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
  extreme: 21,
};

function buildPuzzle(difficulty: Difficulty): Puzzle {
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

/**
 * Checks a generated puzzle against the full rule set a valid Sudoku puzzle
 * must satisfy, returning a human-readable violation per rule broken (empty
 * array means the puzzle is valid):
 *  - the solution is a complete 9x9 grid with no duplicate digit in any row,
 *    column, or 3x3 box;
 *  - every given (non-zero clue) matches the solution at that cell, and the
 *    givens themselves contain no row/column/box duplicate;
 *  - the givens have exactly one solution (not zero, not more than one).
 */
export function findPuzzleViolations(puzzle: Puzzle): string[] {
  const violations: string[] = [];
  const { givens, solution } = puzzle;

  if (!isComplete(solution)) {
    violations.push('Solution is not a complete 9x9 grid (contains empty cells).');
  }
  const solutionConflicts = findConflicts(solution);
  if (solutionConflicts.size > 0) {
    violations.push(
      `Solution has duplicate values violating row/column/box uniqueness at: ${[...solutionConflicts].sort().join(', ')}.`,
    );
  }

  const givenConflicts = findConflicts(givens);
  if (givenConflicts.size > 0) {
    violations.push(
      `Givens contain duplicate values violating row/column/box uniqueness at: ${[...givenConflicts].sort().join(', ')}.`,
    );
  }

  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (givens[r][c] !== 0 && givens[r][c] !== solution[r][c]) {
        violations.push(
          `Given at ${r},${c} is ${givens[r][c]} but the solution has ${solution[r][c]}.`,
        );
      }
    }
  }

  const solutionCount = countSolutions(givens, 2);
  if (solutionCount === 0) {
    violations.push('Givens have no valid solution.');
  } else if (solutionCount > 1) {
    violations.push('Givens have more than one valid solution.');
  }

  return violations;
}

const MAX_GENERATION_ATTEMPTS = 10;
// Greedy digging often stalls a clue or two above the target on the sparsest
// tiers (extreme lands on 21 clues in well under 1% of attempts), so keep
// digging fresh boards until one reaches the target. Attempts are cheap
// (a few ms each), so this is a generous ceiling rather than an expected cost.
const MAX_CLUE_ATTEMPTS = 20000;

export function countClues(grid: Grid): number {
  return grid.flat().filter((v) => v !== 0).length;
}

function buildPuzzleAtTarget(difficulty: Difficulty): Puzzle {
  const target = CLUE_TARGETS[difficulty];
  for (let attempt = 0; attempt < MAX_CLUE_ATTEMPTS; attempt++) {
    const puzzle = buildPuzzle(difficulty);
    if (countClues(puzzle.givens) <= target) return puzzle;
  }
  throw new Error(
    `Could not reach ${target} clues for a ${difficulty} puzzle in ${MAX_CLUE_ATTEMPTS} attempts.`,
  );
}

export function generatePuzzle(difficulty: Difficulty): Puzzle {
  let lastViolations: string[] = [];
  for (let attempt = 0; attempt < MAX_GENERATION_ATTEMPTS; attempt++) {
    const puzzle = buildPuzzleAtTarget(difficulty);
    const violations = findPuzzleViolations(puzzle);
    if (violations.length === 0) return puzzle;
    lastViolations = violations;
    console.error('Rejected an invalid generated puzzle, regenerating:', violations);
  }
  throw new Error(
    `Failed to generate a valid ${difficulty} puzzle after ${MAX_GENERATION_ATTEMPTS} attempts: ${lastViolations.join(' ')}`,
  );
}
