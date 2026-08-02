import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Toolbar } from './Toolbar';
import { useGameStore } from '../state/gameStore';

beforeEach(() => {
  useGameStore.getState().newGame('easy');
});

describe('Toolbar', () => {
  it('fills every empty cell with candidate notes when Fill Notes is clicked', () => {
    render(<Toolbar onNewGame={vi.fn()} />);
    fireEvent.click(screen.getByTestId('fill-notes'));

    const { grid, notes } = useGameStore.getState();
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (grid[r][c] === 0) {
          expect(notes[r][c].size).toBeGreaterThan(0);
        }
      }
    }
  });
});
