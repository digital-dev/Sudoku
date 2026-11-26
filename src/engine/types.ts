export type Digit = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
export type CellValue = Digit | 0;
export type Grid = CellValue[][];
export type Difficulty = 'easy' | 'medium' | 'hard' | 'expert' | 'extreme';

export interface Puzzle {
  givens: Grid;
  solution: Grid;
  difficulty: Difficulty;
}
