import { describe, it, expect } from 'vitest';
import { generateSolution, generatePuzzle, findPuzzleViolations, countClues } from './generator';
import { countSolutions, solve } from './solver';
import { findConflicts, isComplete } from './validate';
import type { Difficulty, Grid, Puzzle } from './types';

describe('generateSolution', () => {
  it('produces a complete grid with no conflicts', () => {
    const grid = generateSolution();
    expect(isComplete(grid)).toBe(true);
    expect(findConflicts(grid).size).toBe(0);
  });
});

describe('findPuzzleViolations', () => {
  function validSolution(): Grid {
    return generateSolution();
  }

  function almostFullGivens(solution: Grid): Grid {
    const givens = solution.map((row) => [...row]) as Grid;
    givens[0][0] = 0;
    givens[0][1] = 0;
    return givens;
  }

  it('reports no violations for a genuinely valid puzzle', () => {
    const puzzle = generatePuzzle('easy');
    expect(findPuzzleViolations(puzzle)).toEqual([]);
  });

  it('flags a solution that is missing cells', () => {
    const solution = validSolution();
    solution[4][4] = 0;
    const puzzle: Puzzle = { givens: almostFullGivens(solution), solution, difficulty: 'easy' };
    const violations = findPuzzleViolations(puzzle);
    expect(violations.some((v) => v.includes('not a complete'))).toBe(true);
  });

  it('flags a solution with a row duplicate', () => {
    const solution = validSolution();
    solution[0][1] = solution[0][0];
    const puzzle: Puzzle = { givens: almostFullGivens(solution), solution, difficulty: 'easy' };
    const violations = findPuzzleViolations(puzzle);
    expect(violations.some((v) => v.startsWith('Solution has duplicate values'))).toBe(true);
  });

  it('flags a solution with a column duplicate', () => {
    const solution = validSolution();
    solution[1][0] = solution[0][0];
    const puzzle: Puzzle = { givens: almostFullGivens(solution), solution, difficulty: 'easy' };
    const violations = findPuzzleViolations(puzzle);
    expect(violations.some((v) => v.startsWith('Solution has duplicate values'))).toBe(true);
  });

  it('flags a solution with a 3x3 box duplicate', () => {
    const solution = validSolution();
    solution[1][1] = solution[0][0];
    const puzzle: Puzzle = { givens: almostFullGivens(solution), solution, difficulty: 'easy' };
    const violations = findPuzzleViolations(puzzle);
    expect(violations.some((v) => v.startsWith('Solution has duplicate values'))).toBe(true);
  });

  it('flags givens that conflict with each other even though the solution is valid', () => {
    const solution = validSolution();
    const givens = solution.map((row) => [...row]) as Grid;
    // Force two givens in the same row to collide, independent of the solution.
    givens[0][0] = givens[0][1] === 0 ? 1 : givens[0][1];
    const puzzle: Puzzle = { givens, solution, difficulty: 'easy' };
    const violations = findPuzzleViolations(puzzle);
    expect(violations.some((v) => v.startsWith('Givens contain duplicate values'))).toBe(true);
  });

  it('flags a given that does not match the solution', () => {
    const solution = validSolution();
    const givens = almostFullGivens(solution);
    givens[3][3] = (solution[3][3] === 9 ? 8 : solution[3][3] + 1) as Grid[number][number];
    const puzzle: Puzzle = { givens, solution, difficulty: 'easy' };
    const violations = findPuzzleViolations(puzzle);
    expect(violations.some((v) => v.includes('does not match the solution') || v.includes('but the solution has'))).toBe(true);
  });

  it('flags givens with no solution', () => {
    const solution = validSolution();
    const givens = solution.map((row) => [...row]) as Grid;
    // Zero a cell, then poison it so no legal digit fits (row+col+box already have 1-9 minus a friend).
    givens[0][0] = 0;
    // Make row 0 already contain every digit except the one that belongs at (0,0),
    // and put that missing digit as a conflicting clue elsewhere in the same box,
    // so the empty cell has zero legal candidates.
    const missing = solution[0][0];
    outer: for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        if ((r !== 0 || c !== 0) && givens[r][c] !== missing) {
          givens[r][c] = missing;
          break outer;
        }
      }
    }
    const puzzle: Puzzle = { givens, solution, difficulty: 'easy' };
    const violations = findPuzzleViolations(puzzle);
    // Either the induced given/given conflict or the resulting unsolvability must be flagged.
    expect(violations.length).toBeGreaterThan(0);
  });

  it('flags givens with more than one solution', () => {
    const solution = validSolution();
    // Removing every cell leaves 0 givens, which trivially has far more than one solution.
    const givens: Grid = solution.map(() => [0, 0, 0, 0, 0, 0, 0, 0, 0]) as Grid;
    const puzzle: Puzzle = { givens, solution, difficulty: 'easy' };
    const violations = findPuzzleViolations(puzzle);
    expect(violations.some((v) => v.includes('more than one valid solution'))).toBe(true);
  });
});

describe('generatePuzzle', () => {
  const difficulties: Difficulty[] = ['easy', 'medium', 'hard', 'expert', 'extreme'];

  it.each(difficulties)(
    'produces a %s puzzle with a unique solution',
    (difficulty) => {
      const puzzle = generatePuzzle(difficulty);
      const workingCopy = puzzle.givens.map((row) => [...row]);
      expect(countSolutions(workingCopy as typeof puzzle.givens, 2)).toBe(1);

      const solved = solve(puzzle.givens.map((row) => [...row]) as typeof puzzle.givens);
      expect(solved).toEqual(puzzle.solution);
    },
    20000,
  );

  it('has fewer givens for harder difficulties', { timeout: 20000 }, () => {
    const countClues = (grid: number[][]) =>
      grid.flat().filter((v) => v !== 0).length;

    const easy = generatePuzzle('easy');
    const expert = generatePuzzle('expert');
    expect(countClues(easy.givens)).toBeGreaterThan(countClues(expert.givens));
  });
});

describe('extreme difficulty', () => {
  const EXTREME_CLUES = 21;
  const SAMPLES = 10;

  it(
    `produces valid, uniquely solvable boards with at most ${EXTREME_CLUES} clues`,
    { timeout: 120000 },
    () => {
      for (let i = 0; i < SAMPLES; i++) {
        const puzzle = generatePuzzle('extreme');
        expect(puzzle.difficulty).toBe('extreme');
        expect(countClues(puzzle.givens)).toBeLessThanOrEqual(EXTREME_CLUES);
        expect(findPuzzleViolations(puzzle)).toEqual([]);
        expect(isComplete(puzzle.solution)).toBe(true);
        expect(findConflicts(puzzle.solution).size).toBe(0);
        expect(countSolutions(puzzle.givens, 2)).toBe(1);
        expect(solve(puzzle.givens.map((row) => [...row]) as Grid)).toEqual(puzzle.solution);
      }
    },
  );

  it('is strictly sparser than every other difficulty', { timeout: 120000 }, () => {
    const extreme = countClues(generatePuzzle('extreme').givens);
    for (const d of ['easy', 'medium', 'hard', 'expert'] as Difficulty[]) {
      expect(extreme).toBeLessThan(countClues(generatePuzzle(d).givens));
    }
  });
});
