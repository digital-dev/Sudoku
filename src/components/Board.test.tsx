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
});
