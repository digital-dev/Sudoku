import { describe, it, expect, beforeEach } from 'vitest';
import { useGameStore } from './gameStore';
import { isValidPlacement } from '../engine/solver';

beforeEach(() => {
  useGameStore.getState().newGame('easy');
});

describe('newGame', () => {
  it('populates a 9x9 grid matching the givens', () => {
    const { grid, givens } = useGameStore.getState();
    expect(grid).toEqual(givens);
    expect(grid.length).toBe(9);
  });
});

describe('enterDigit', () => {
  it('does nothing when no cell is selected', () => {
    const before = useGameStore.getState().grid;
    useGameStore.getState().enterDigit(5);
    expect(useGameStore.getState().grid).toEqual(before);
  });

  it('sets the value at the selected empty cell', () => {
    const { givens } = useGameStore.getState();
    const emptyPos = findEmptyCell(givens);
    useGameStore.getState().selectCell(...emptyPos);
    useGameStore.getState().enterDigit(7);
    const [r, c] = emptyPos;
    expect(useGameStore.getState().grid[r][c]).toBe(7);
  });

  it('refuses to overwrite a given cell', () => {
    const { givens } = useGameStore.getState();
    const givenPos = findGivenCell(givens);
    useGameStore.getState().selectCell(...givenPos);
    const originalValue = givens[givenPos[0]][givenPos[1]];
    useGameStore.getState().enterDigit(((originalValue % 9) + 1) as number);
    expect(useGameStore.getState().grid[givenPos[0]][givenPos[1]]).toBe(originalValue);
  });

  it('toggles a pencil-mark note instead of setting a value in notes mode', () => {
    const { givens } = useGameStore.getState();
    const emptyPos = findEmptyCell(givens);
    useGameStore.getState().selectCell(...emptyPos);
    useGameStore.getState().toggleNotesMode();
    useGameStore.getState().enterDigit(3);
    const [r, c] = emptyPos;
    expect(useGameStore.getState().grid[r][c]).toBe(0);
    expect(useGameStore.getState().notes[r][c].has(3)).toBe(true);
  });
});

describe('note cleanup on placement', () => {
  // Deterministic fixture, independent of the random puzzle newGame() produces:
  // an all-empty, all-editable 9x9 board with hand-placed notes at cells that
  // are guaranteed row/column/box peers of (0,0).
  function setupNotesFixture() {
    const emptyGrid = () => Array.from({ length: 9 }, () => Array(9).fill(0));
    const notes = Array.from({ length: 9 }, () =>
      Array.from({ length: 9 }, () => new Set<number>()),
    );
    notes[0][0].add(5); // target cell
    notes[0][3].add(5); // row peer
    notes[0][3].add(7); // unrelated digit, should survive
    notes[4][0].add(5); // column peer
    notes[1][1].add(5); // box peer
    notes[8][8].add(5); // not a peer of (0,0) at all — should survive

    useGameStore.setState({
      givens: emptyGrid(),
      solution: emptyGrid(),
      grid: emptyGrid(),
      notes,
      selected: null,
      history: [],
      future: [],
    });
  }

  it('removes a filled digit from peer notes in the same row, column, and box', () => {
    setupNotesFixture();
    useGameStore.getState().selectCell(0, 0);
    useGameStore.getState().enterDigit(5);

    const { notes } = useGameStore.getState();
    expect(notes[0][0].size).toBe(0);
    expect(notes[0][3].has(5)).toBe(false);
    expect(notes[4][0].has(5)).toBe(false);
    expect(notes[1][1].has(5)).toBe(false);
  });

  it('does not touch peer notes for other digits or non-peer cells', () => {
    setupNotesFixture();
    useGameStore.getState().selectCell(0, 0);
    useGameStore.getState().enterDigit(5);

    const { notes } = useGameStore.getState();
    expect(notes[0][3].has(7)).toBe(true);
    expect(notes[8][8].has(5)).toBe(true);
  });

  it('clears peer notes when a hint fills a cell', () => {
    setupNotesFixture();
    useGameStore.setState((state) => {
      const solution = state.solution.map((row) => [...row]);
      solution[0][0] = 5;
      return { solution };
    });
    useGameStore.getState().selectCell(0, 0);
    useGameStore.getState().hint();

    const { notes } = useGameStore.getState();
    expect(notes[0][0].size).toBe(0);
    expect(notes[0][3].has(5)).toBe(false);
    expect(notes[4][0].has(5)).toBe(false);
    expect(notes[1][1].has(5)).toBe(false);
  });
});

describe('fillNotes', () => {
  it('fills every empty cell with its valid candidate digits', () => {
    const { grid, solution } = useGameStore.getState();
    useGameStore.getState().fillNotes();
    const { notes } = useGameStore.getState();
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (grid[r][c] !== 0) {
          expect(notes[r][c].size).toBe(0);
        } else {
          expect(notes[r][c].has(solution[r][c])).toBe(true);
        }
      }
    }
  });

  it('overwrites any existing manual notes with the real candidate set', () => {
    const { givens, grid } = useGameStore.getState();
    const emptyPos = findEmptyCell(givens);
    const [r, c] = emptyPos;
    const invalidDigit = [1, 2, 3, 4, 5, 6, 7, 8, 9].find(
      (digit) => !isValidPlacement(grid, r, c, digit),
    );
    if (invalidDigit === undefined) return; // every digit happens to be a candidate here; nothing to prove

    useGameStore.getState().selectCell(r, c);
    useGameStore.getState().toggleNotesMode();
    useGameStore.getState().enterDigit(invalidDigit);
    expect(useGameStore.getState().notes[r][c].has(invalidDigit)).toBe(true);

    useGameStore.getState().fillNotes();
    expect(useGameStore.getState().notes[r][c].has(invalidDigit)).toBe(false);
  });

  it('is undoable', () => {
    useGameStore.getState().fillNotes();
    const { notes: afterFill } = useGameStore.getState();
    const filledCount = afterFill.flat().filter((cell) => cell.size > 0).length;
    expect(filledCount).toBeGreaterThan(0);

    useGameStore.getState().undo();
    const { notes: afterUndo } = useGameStore.getState();
    expect(afterUndo.flat().every((cell) => cell.size === 0)).toBe(true);
  });
});

describe('undo/redo', () => {
  it('reverts and reapplies the last move', () => {
    const { givens } = useGameStore.getState();
    const emptyPos = findEmptyCell(givens);
    useGameStore.getState().selectCell(...emptyPos);
    useGameStore.getState().enterDigit(4);
    const [r, c] = emptyPos;
    expect(useGameStore.getState().grid[r][c]).toBe(4);

    useGameStore.getState().undo();
    expect(useGameStore.getState().grid[r][c]).toBe(0);

    useGameStore.getState().redo();
    expect(useGameStore.getState().grid[r][c]).toBe(4);
  });
});

describe('hint', () => {
  it('fills the selected cell with the solution value', () => {
    const { givens, solution } = useGameStore.getState();
    const emptyPos = findEmptyCell(givens);
    useGameStore.getState().selectCell(...emptyPos);
    useGameStore.getState().hint();
    const [r, c] = emptyPos;
    expect(useGameStore.getState().grid[r][c]).toBe(solution[r][c]);
  });
});

describe('conflicts and isWon', () => {
  it('reports a conflict when two equal values share a row', () => {
    const { grid } = useGameStore.getState();
    const rowIdx = grid.findIndex((row) => row.filter((v) => v === 0).length >= 2);
    const emptyCols = grid[rowIdx]
      .map((v, i) => (v === 0 ? i : -1))
      .filter((i) => i !== -1);

    useGameStore.getState().selectCell(rowIdx, emptyCols[0]);
    useGameStore.getState().enterDigit(9);
    useGameStore.getState().selectCell(rowIdx, emptyCols[1]);
    useGameStore.getState().enterDigit(9);

    const conflicts = useGameStore.getState().conflicts();
    expect(conflicts.has(`${rowIdx},${emptyCols[0]}`)).toBe(true);
  });

  it('is not won on a fresh game', () => {
    expect(useGameStore.getState().isWon()).toBe(false);
  });
});

describe('incorrectCells', () => {
  it('flags a wrong digit even when it creates no row/column/box duplicate', () => {
    const { givens, solution } = useGameStore.getState();
    const emptyPos = findEmptyCell(givens);
    const [r, c] = emptyPos;
    const correctDigit = solution[r][c];
    const wrongDigit = ((correctDigit % 9) + 1) as number;

    useGameStore.getState().selectCell(r, c);
    useGameStore.getState().enterDigit(wrongDigit);

    // This wrong digit may or may not create a literal duplicate depending on
    // the random puzzle, but it must always be reported as incorrect.
    expect(useGameStore.getState().incorrectCells().has(`${r},${c}`)).toBe(true);
  });

  it('does not flag a correctly placed digit', () => {
    const { givens, solution } = useGameStore.getState();
    const emptyPos = findEmptyCell(givens);
    const [r, c] = emptyPos;

    useGameStore.getState().selectCell(r, c);
    useGameStore.getState().enterDigit(solution[r][c]);

    expect(useGameStore.getState().incorrectCells().has(`${r},${c}`)).toBe(false);
  });

  it('does not flag empty cells or given cells', () => {
    const { givens } = useGameStore.getState();
    const givenPos = findGivenCell(givens);
    const incorrect = useGameStore.getState().incorrectCells();
    expect(incorrect.has(`${givenPos[0]},${givenPos[1]}`)).toBe(false);
    expect(incorrect.size).toBe(0);
  });
});

function findEmptyCell(grid: number[][]): [number, number] {
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (grid[r][c] === 0) return [r, c];
    }
  }
  throw new Error('no empty cell found');
}

function findGivenCell(grid: number[][]): [number, number] {
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (grid[r][c] !== 0) return [r, c];
    }
  }
  throw new Error('no given cell found');
}
