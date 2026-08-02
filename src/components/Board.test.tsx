import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Board } from './Board';
import { useGameStore } from '../state/gameStore';

beforeEach(() => {
  useGameStore.getState().newGame('easy');
});

describe('Board', () => {
  it('renders 81 cells', () => {
    render(<Board />);
    expect(screen.getAllByTestId(/^cell-/)).toHaveLength(81);
  });

  it('selects a cell on click', () => {
    render(<Board />);
    fireEvent.click(screen.getByTestId('cell-0-0'));
    expect(useGameStore.getState().selected).toEqual([0, 0]);
  });

  it('flags a wrong digit as a conflict even without a row/column/box duplicate', () => {
    const { givens, solution } = useGameStore.getState();
    let emptyPos: [number, number] | null = null;
    for (let r = 0; r < 9 && !emptyPos; r++) {
      for (let c = 0; c < 9; c++) {
        if (givens[r][c] === 0) {
          emptyPos = [r, c];
          break;
        }
      }
    }
    const [r, c] = emptyPos!;
    const wrongDigit = ((solution[r][c] % 9) + 1) as number;
    useGameStore.getState().selectCell(r, c);
    useGameStore.getState().enterDigit(wrongDigit);

    render(<Board />);
    expect(screen.getByTestId(`cell-${r}-${c}`).className).toContain('cell--conflict');
  });
});
