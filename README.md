# Sudoku

[![License: AGPL-3.0](https://img.shields.io/github/license/digital-dev/Sudoku)](LICENSE)
[![Last commit](https://img.shields.io/github/last-commit/digital-dev/Sudoku)](https://github.com/digital-dev/Sudoku/commits/main)
[![Electron](https://img.shields.io/badge/Electron-43-47848F?logo=electron&logoColor=white)](https://www.electronjs.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![Tests: Vitest](https://img.shields.io/badge/tests-Vitest-6E9F18?logo=vitest&logoColor=white)](https://vitest.dev/)
[![Platforms](https://img.shields.io/badge/platforms-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey)](#building-installers)

A cross-platform desktop Sudoku game built with Electron, React and TypeScript.
Puzzles are generated locally, so there is no server or network dependency, and every puzzle has exactly one solution.

## Features

- Five difficulty levels: Easy (42 clues), Medium (33), Hard (27), Expert (23), Extreme (21), tuned by clue count
- Pencil-mark notes mode
- Unlimited undo / redo
- Free, unlimited hints
- Digits that conflict with the rules or deviate from the solution are highlighted
- Pausable timer
- In-progress game is saved and restored across restarts
- Light / dark theme
- Full keyboard support

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| Arrow keys | Move selection |
| `1`-`9` | Enter digit (or note, in notes mode) |
| `Backspace` / `Delete` | Clear cell |
| `N` | Toggle notes mode |
| `U` / `R` | Undo / redo |
| `H` | Hint |
| `P` | Pause / resume |

## Getting started

Requires [Node.js](https://nodejs.org/) 20 or newer.

```sh
git clone https://github.com/digital-dev/Sudoku.git
cd Sudoku
npm install
npm run dev
```

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Vite and Electron with hot reload |
| `npm run build` | Build renderer and main process |
| `npm run dist` | Build and package installers with electron-builder |
| `npm test` | Run the Vitest suite once |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run lint` | Lint with ESLint |

## Building installers

`npm run dist` packages the app into `release/` using electron-builder:

- Windows: NSIS installer
- macOS: DMG (must be built on macOS; builds are unsigned)
- Linux: AppImage

## How puzzles are generated

1. A randomized backtracking solver fills an empty grid with a complete valid solution.
2. Cells are removed one at a time in random order. After each removal the solver counts solutions (capped at 2); if the puzzle is no longer unique, the cell is restored.
3. Removal stops at the clue count for the chosen difficulty.

## Project layout

```
electron/   main process, preload, persistent store
src/engine/ generator, solver, validation
src/state/  Zustand game store
src/components/  React UI
docs/       design spec and implementation plan
```

## License

[AGPL-3.0](LICENSE)
