import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createGameStore, type SavedGame } from './store';

let tmpDir: string;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sudoku-store-test-'));
});

afterEach(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

const sampleGame: SavedGame = {
  givens: [[1, 0, 0]],
  solution: [[1, 2, 3]],
  grid: [[1, 0, 0]],
  notes: [[[], [2, 3], []]],
  difficulty: 'medium',
  elapsedSeconds: 42,
};

describe('createGameStore', () => {
  it('returns null for loadGame before any save', () => {
    const store = createGameStore({ cwd: tmpDir });
    expect(store.loadGame()).toBeNull();
  });

  it('round-trips a saved game', () => {
    const store = createGameStore({ cwd: tmpDir });
    store.saveGame(sampleGame);
    expect(store.loadGame()).toEqual(sampleGame);
  });

  it('clears a saved game', () => {
    const store = createGameStore({ cwd: tmpDir });
    store.saveGame(sampleGame);
    store.clearGame();
    expect(store.loadGame()).toBeNull();
  });

  it('defaults settings to light theme', () => {
    const store = createGameStore({ cwd: tmpDir });
    expect(store.loadSettings()).toEqual({ theme: 'light' });
  });

  it('round-trips saved settings', () => {
    const store = createGameStore({ cwd: tmpDir });
    store.saveSettings({ theme: 'dark' });
    expect(store.loadSettings()).toEqual({ theme: 'dark' });
  });
});
