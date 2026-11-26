import Store from 'electron-store';

export interface SavedGame {
  givens: number[][];
  solution: number[][];
  grid: number[][];
  notes: number[][][];
  difficulty: 'easy' | 'medium' | 'hard' | 'expert' | 'extreme';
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
      try {
        store.set('currentGame', game);
      } catch (err) {
        console.error('Failed to save game:', err);
      }
    },
    loadGame(): SavedGame | null {
      try {
        return store.get('currentGame');
      } catch (err) {
        console.error('Failed to load game:', err);
        return null;
      }
    },
    clearGame(): void {
      try {
        store.set('currentGame', null);
      } catch (err) {
        console.error('Failed to clear game:', err);
      }
    },
    saveSettings(settings: Settings): void {
      try {
        store.set('settings', settings);
      } catch (err) {
        console.error('Failed to save settings:', err);
      }
    },
    loadSettings(): Settings {
      try {
        return store.get('settings');
      } catch (err) {
        console.error('Failed to load settings:', err);
        return { theme: 'light' };
      }
    },
  };
}
