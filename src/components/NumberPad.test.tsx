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
});
