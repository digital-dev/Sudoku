import { app, BrowserWindow, ipcMain } from 'electron';
import path from 'node:path';
import { createGameStore, type SavedGame, type Settings } from './store';

const gameStore = createGameStore();

let mainWindow: BrowserWindow | null = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 900,
    height: 900,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

ipcMain.handle('save-game', (_event, game: SavedGame) => gameStore.saveGame(game));
ipcMain.handle('load-game', () => gameStore.loadGame());
ipcMain.handle('clear-game', () => gameStore.clearGame());
ipcMain.handle('save-settings', (_event, settings: Settings) => gameStore.saveSettings(settings));
ipcMain.handle('load-settings', () => gameStore.loadSettings());

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
