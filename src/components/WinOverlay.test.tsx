import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { WinOverlay } from './WinOverlay';
import { useGameStore } from '../state/gameStore';

beforeEach(() => {
  useGameStore.getState().newGame('easy');
});

describe('WinOverlay', () => {
  it('renders nothing when the game is not won', () => {
    render(<WinOverlay onNewGame={vi.fn()} />);
    expect(screen.queryByTestId('win-overlay')).toBeNull();
  });

  it('renders when the grid is fully solved', () => {
    const { solution } = useGameStore.getState();
    useGameStore.setState({ grid: solution.map((row) => [...row]) as typeof solution });
    render(<WinOverlay onNewGame={vi.fn()} />);
    expect(screen.getByTestId('win-overlay')).toBeInTheDocument();
  });
});
