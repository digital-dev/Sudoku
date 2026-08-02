import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { NumberPad } from './NumberPad';
import { useGameStore } from '../state/gameStore';

beforeEach(() => {
  useGameStore.getState().newGame('easy');
});

function findEmptyCell(): [number, number] {
  const { givens } = useGameStore.getState();
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (givens[r][c] === 0) return [r, c];
    }
  }
  throw new Error('no empty cell');
}

describe('NumberPad', () => {
  it('enters a digit into the selected cell', () => {
    const [row, col] = findEmptyCell();
    useGameStore.getState().selectCell(row, col);
    render(<NumberPad />);
    fireEvent.click(screen.getByTestId('numpad-5'));
    expect(useGameStore.getState().grid[row][col]).toBe(5);
  });

  it('shows a digit normally while fewer than 9 correct instances are placed', () => {
    render(<NumberPad />);
    const button = screen.getByTestId('numpad-5');
    expect(button).toHaveTextContent('5');
    expect(button).not.toBeDisabled();
  });

  it('replaces a fully and correctly placed digit with a checkmark and disables it', () => {
    const { solution } = useGameStore.getState();
    useGameStore.setState({ grid: solution.map((row) => [...row]) });

    render(<NumberPad />);

    for (let digit = 1; digit <= 9; digit++) {
      const button = screen.getByTestId(`numpad-${digit}`);
      expect(button).toHaveTextContent('✓');
      expect(button).toBeDisabled();
    }
  });

  it('does not mark a digit complete if one of its 9 placements is wrong', () => {
    const { solution, givens } = useGameStore.getState();
    const grid = solution.map((row) => [...row]);

    // Find a cell holding a '5' that isn't a given, and corrupt it so the
    // solved grid no longer has all nine correct '5's.
    outer: for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (solution[r][c] === 5 && givens[r][c] === 0) {
          grid[r][c] = 6;
          break outer;
        }
      }
    }
    useGameStore.setState({ grid });

    render(<NumberPad />);
    const button = screen.getByTestId('numpad-5');
    expect(button).toHaveTextContent('5');
    expect(button).not.toBeDisabled();
  });
});
