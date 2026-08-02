import { contextBridge, ipcRenderer } from 'electron';
import type { SavedGame, Settings } from './store';

contextBridge.exposeInMainWorld('sudokuAPI', {
  saveGame: (game: SavedGame): Promise<void> => ipcRenderer.invoke('save-game', game),
  loadGame: (): Promise<SavedGame | null> => ipcRenderer.invoke('load-game'),
  clearGame: (): Promise<void> => ipcRenderer.invoke('clear-game'),
  saveSettings: (settings: Settings): Promise<void> =>
    ipcRenderer.invoke('save-settings', settings),
  loadSettings: (): Promise<Settings> => ipcRenderer.invoke('load-settings'),
});
