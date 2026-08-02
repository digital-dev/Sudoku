import type { SavedGame, Settings } from '../electron/store';

declare global {
  interface Window {
    sudokuAPI: {
      saveGame: (game: SavedGame) => Promise<void>;
      loadGame: () => Promise<SavedGame | null>;
      clearGame: () => Promise<void>;
      saveSettings: (settings: Settings) => Promise<void>;
      loadSettings: () => Promise<Settings>;
    };
  }
}

export {};
