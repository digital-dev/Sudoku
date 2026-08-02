import Store from 'electron-store';

export interface SavedGame {
  givens: number[][];
  solution: number[][];
  grid: number[][];
  notes: number[][][];
  difficulty: 'easy' | 'medium' | 'hard' | 'expert';
  elapsedSeconds: number;
}

export interface Settings {
  theme: 'light' | 'dark';
}

interface StoreSchema {
  currentGame: SavedGame | null;
  settings: Settings;
}

export function createGameStore(options?: { cwd?: string }) {
  const store = new Store<StoreSchema>({
    cwd: options?.cwd,
    defaults: {
      currentGame: null,
      settings: { theme: 'light' },
    },
  });

  return {
    saveGame(game: SavedGame): void {
      store.set('currentGame', game);
    },
    loadGame(): SavedGame | null {
      return store.get('currentGame');
    },
    clearGame(): void {
      store.set('currentGame', null);
    },
    saveSettings(settings: Settings): void {
      store.set('settings', settings);
    },
    loadSettings(): Settings {
      return store.get('settings');
    },
  };
}
