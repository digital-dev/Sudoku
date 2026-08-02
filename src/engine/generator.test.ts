import { describe, it, expect } from 'vitest';
import { generateSolution, generatePuzzle } from './generator';
import { countSolutions, solve } from './solver';
import { findConflicts, isComplete } from './validate';
import type { Difficulty } from './types';

describe('generateSolution', () => {
  it('produces a complete grid with no conflicts', () => {
    const grid = generateSolution();
    expect(isComplete(grid)).toBe(true);
    expect(findConflicts(grid).size).toBe(0);
  });
});

describe('generatePuzzle', () => {
  const difficulties: Difficulty[] = ['easy', 'medium', 'hard', 'expert'];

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
