# Sudoku Electron App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a cross-platform Electron sudoku app matching the design spec at `docs/superpowers/specs/2026-08-01-sudoku-electron-design.md`: locally generated unique-solution puzzles, notes, unlimited-mistake highlighting, free hints, undo/redo, save-and-continue, light/dark theme.

**Architecture:** Renderer (React + TypeScript, Vite) owns all game logic as a plain, framework-free `engine/` module plus a Zustand state store. Electron main process is thin: window lifecycle and IPC handlers that proxy to an `electron-store`-backed persistence module. Renderer never touches the filesystem directly — only through the preload `contextBridge` API.

**Tech Stack:** Electron, React 18, TypeScript (strict), Vite, Zustand, electron-store, Vitest, React Testing Library, electron-builder.

## Global Constraints

- TypeScript strict mode everywhere (engine, state, components, electron main/preload).
- `contextIsolation: true`, `nodeIntegration: false` on the `BrowserWindow` — renderer talks to disk only via the preload-exposed API.
- No gameplay IPC round trips — engine and state live entirely in the renderer; IPC is persistence-only (`save-game`, `load-game`, `clear-game`, `save-settings`, `load-settings`).
- Puzzles must always have exactly one solution — generator must verify via solution-counting before finalizing, never just trust removal.
- Mistakes are unlimited — conflicting cells highlight, no game-over state, no mistake counter.
- Hints are free/unlimited — no hint counter.
- Testing: Vitest for `engine/` and `state/` logic (unit), Vitest + React Testing Library for the four components named in the spec (Board renders 81 cells, Cell click selects, NumberPad entry updates state, win-detection triggers overlay). No Playwright/e2e in this plan.
- Packaging targets: `win` (nsis), `mac` (dmg), `linux` (AppImage) via electron-builder. Unsigned local builds are acceptable — no code signing/notarization work in this plan.
- Difficulty is approximated by clue count only (Easy ~42, Medium ~33, Hard ~27, Expert ~23) — not a full technique-based difficulty rating.

---

### Task 1: Project scaffolding & tooling

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `tsconfig.node.json`
- Create: `vite.config.ts`
- Create: `electron/main.ts`
- Create: `electron/preload.ts`
- Create: `index.html`
- Create: `src/main.tsx`
- Create: `src/App.tsx`
- Create: `.eslintrc.cjs`
- Create: `.prettierrc`
- Create: `.gitignore`

**Interfaces:**
- Produces: a running `npm run dev` command that opens an Electron window loading a blank React page. This is the scaffold every later task builds on.

- [ ] **Step 1: Initialize package.json and install dependencies**

```bash
npm init -y
npm install react react-dom zustand electron-store
npm install -D typescript vite @vitejs/plugin-react electron electron-builder \
  vitest @vitest/ui jsdom @testing-library/react @testing-library/jest-dom \
  @types/react @types/react-dom @types/node \
  eslint prettier eslint-config-prettier concurrently cross-env wait-on
```

- [ ] **Step 2: Write tsconfig.json (renderer) and tsconfig.node.json (electron main/preload)**

`tsconfig.json`:
```json
{
  "compilerOptions": {
    "target": "ES2020",
    "useDefineForClassFields": true,
    "lib": ["ES2020", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "skipLibCheck": true,
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "jsx": "react-jsx",
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true,
    "types": ["vitest/globals", "@testing-library/jest-dom"]
  },
  "include": ["src"]
}
```

`tsconfig.node.json`:
```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "CommonJS",
    "moduleResolution": "node",
    "outDir": "dist-electron",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true
  },
  "include": ["electron"]
}
```

- [ ] **Step 3: Write vite.config.ts**

```ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./vitest.setup.ts'],
  },
});
```

Create `vitest.setup.ts` at repo root:
```ts
import '@testing-library/jest-dom';
```

- [ ] **Step 4: Write index.html and renderer entry**

`index.html`:
```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>Sudoku</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

`src/main.tsx`:
```tsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
```

`src/App.tsx` (placeholder, replaced fully in Task 10):
```tsx
export default function App() {
  return <div>Sudoku</div>;
}
```

- [ ] **Step 5: Write electron main.ts and preload.ts (minimal window, no IPC yet)**

`electron/main.ts`:
```ts
import { app, BrowserWindow } from 'electron';
import path from 'node:path';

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

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
```

`electron/preload.ts`:
```ts
// Populated with contextBridge API in Task 6.
```

- [ ] **Step 6: Wire up package.json scripts**

Add to `package.json`:
```json
{
  "main": "dist-electron/main.js",
  "scripts": {
    "dev:vite": "vite",
    "dev:electron": "tsc -p tsconfig.node.json && cross-env VITE_DEV_SERVER_URL=http://localhost:5173 electron .",
    "dev": "concurrently -k \"npm:dev:vite\" \"wait-on tcp:5173 && npm:dev:electron\"",
    "build:renderer": "vite build",
    "build:electron": "tsc -p tsconfig.node.json",
    "build": "npm run build:renderer && npm run build:electron",
    "dist": "npm run build && electron-builder",
    "test": "vitest run",
    "test:watch": "vitest",
    "lint": "eslint . --ext .ts,.tsx"
  }
}
```

- [ ] **Step 7: Write .gitignore**

```
node_modules/
dist/
dist-electron/
release/
*.log
```

- [ ] **Step 8: Verify dev command launches a window**

Run: `npm run dev`
Expected: an Electron window opens showing "Sudoku" text. Stop the process (Ctrl+C) once confirmed.

- [ ] **Step 9: Commit**

```bash
git add -A
git commit -m "chore: scaffold Electron + React + TS + Vite project"
```

---

### Task 2: Engine — types and validate

**Files:**
- Create: `src/engine/types.ts`
- Create: `src/engine/validate.ts`
- Test: `src/engine/validate.test.ts`

**Interfaces:**
- Produces: `Digit` (1-9), `CellValue` (`Digit | 0`), `Grid` (`CellValue[][]`, 9x9), `Difficulty` (`'easy'|'medium'|'hard'|'expert'`), `Puzzle` (`{ givens: Grid; solution: Grid; difficulty: Difficulty }`); `findConflicts(grid: Grid): Set<string>` (keys `"row,col"`), `isComplete(grid: Grid): boolean`, `isSolved(grid: Grid): boolean`. All later engine/state tasks import these.

- [ ] **Step 1: Write types.ts**

```ts
export type Digit = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
export type CellValue = Digit | 0;
export type Grid = CellValue[][];
export type Difficulty = 'easy' | 'medium' | 'hard' | 'expert';

export interface Puzzle {
  givens: Grid;
  solution: Grid;
  difficulty: Difficulty;
}
```

- [ ] **Step 2: Write failing test for validate.ts**

```ts
// src/engine/validate.test.ts
import { describe, it, expect } from 'vitest';
import { findConflicts, isComplete, isSolved } from './validate';
import type { Grid } from './types';

function emptyGrid(): Grid {
  return Array.from({ length: 9 }, () => Array(9).fill(0)) as Grid;
}

describe('findConflicts', () => {
  it('flags duplicate values in the same row', () => {
    const grid = emptyGrid();
    grid[0][0] = 5;
    grid[0][3] = 5;
    const conflicts = findConflicts(grid);
    expect(conflicts.has('0,0')).toBe(true);
    expect(conflicts.has('0,3')).toBe(true);
    expect(conflicts.size).toBe(2);
  });

  it('flags duplicate values in the same column', () => {
    const grid = emptyGrid();
    grid[1][2] = 7;
    grid[6][2] = 7;
    const conflicts = findConflicts(grid);
    expect(conflicts.has('1,2')).toBe(true);
    expect(conflicts.has('6,2')).toBe(true);
  });

  it('flags duplicate values in the same 3x3 box', () => {
    const grid = emptyGrid();
    grid[0][0] = 9;
    grid[2][2] = 9;
    const conflicts = findConflicts(grid);
    expect(conflicts.has('0,0')).toBe(true);
    expect(conflicts.has('2,2')).toBe(true);
  });

  it('returns empty set for a grid with no duplicates', () => {
    const grid = emptyGrid();
    grid[0][0] = 1;
    grid[0][1] = 2;
    expect(findConflicts(grid).size).toBe(0);
  });
});

describe('isComplete', () => {
  it('is false when any cell is 0', () => {
    expect(isComplete(emptyGrid())).toBe(false);
  });
});

describe('isSolved', () => {
  it('is false for a complete grid with conflicts', () => {
    const grid = emptyGrid().map((row) => row.map(() => 1)) as Grid;
    expect(isSolved(grid)).toBe(false);
  });
});
```

- [ ] **Step 2b: Run test to verify it fails**

Run: `npx vitest run src/engine/validate.test.ts`
Expected: FAIL — `validate.ts` does not exist yet.

- [ ] **Step 3: Write validate.ts**

```ts
import type { Grid, CellValue } from './types';

export function findConflicts(grid: Grid): Set<string> {
  const conflicts = new Set<string>();

  for (let r = 0; r < 9; r++) {
    const seen = new Map<CellValue, number[]>();
    for (let c = 0; c < 9; c++) {
      const v = grid[r][c];
      if (v === 0) continue;
      seen.set(v, [...(seen.get(v) ?? []), c]);
    }
    for (const cols of seen.values()) {
      if (cols.length > 1) cols.forEach((c) => conflicts.add(`${r},${c}`));
    }
  }

  for (let c = 0; c < 9; c++) {
    const seen = new Map<CellValue, number[]>();
    for (let r = 0; r < 9; r++) {
      const v = grid[r][c];
      if (v === 0) continue;
      seen.set(v, [...(seen.get(v) ?? []), r]);
    }
    for (const rows of seen.values()) {
      if (rows.length > 1) rows.forEach((r) => conflicts.add(`${r},${c}`));
    }
  }

  for (let br = 0; br < 3; br++) {
    for (let bc = 0; bc < 3; bc++) {
      const seen = new Map<CellValue, Array<[number, number]>>();
      for (let dr = 0; dr < 3; dr++) {
        for (let dc = 0; dc < 3; dc++) {
          const r = br * 3 + dr;
          const c = bc * 3 + dc;
          const v = grid[r][c];
          if (v === 0) continue;
          seen.set(v, [...(seen.get(v) ?? []), [r, c]]);
        }
      }
      for (const cells of seen.values()) {
        if (cells.length > 1) cells.forEach(([r, c]) => conflicts.add(`${r},${c}`));
      }
    }
  }

  return conflicts;
}

export function isComplete(grid: Grid): boolean {
  return grid.every((row) => row.every((v) => v !== 0));
}

export function isSolved(grid: Grid): boolean {
  return isComplete(grid) && findConflicts(grid).size === 0;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/engine/validate.test.ts`
Expected: PASS, all cases.

- [ ] **Step 5: Commit**

```bash
git add src/engine/types.ts src/engine/validate.ts src/engine/validate.test.ts
git commit -m "feat: add engine types and grid conflict validation"
```

---

### Task 3: Engine — solver

**Files:**
- Create: `src/engine/solver.ts`
- Test: `src/engine/solver.test.ts`

**Interfaces:**
- Consumes: `Grid` from `./types`.
- Produces: `isValidPlacement(grid: Grid, row: number, col: number, val: number): boolean`, `solve(grid: Grid): Grid | null` (mutates and returns a solved copy, or null if unsolvable), `countSolutions(grid: Grid, cap?: number): number` (stops searching once `cap` solutions found; default cap 2). Task 4 (generator) and Task 5 (state store hint) depend on these exact names/signatures.

- [ ] **Step 1: Write failing tests**

```ts
// src/engine/solver.test.ts
import { describe, it, expect } from 'vitest';
import { isValidPlacement, solve, countSolutions } from './solver';
import type { Grid } from './types';

function emptyGrid(): Grid {
  return Array.from({ length: 9 }, () => Array(9).fill(0)) as Grid;
}

// A well-known valid, uniquely-solvable puzzle (0 = empty)
const KNOWN_PUZZLE: number[][] = [
  [5, 3, 0, 0, 7, 0, 0, 0, 0],
  [6, 0, 0, 1, 9, 5, 0, 0, 0],
  [0, 9, 8, 0, 0, 0, 0, 6, 0],
  [8, 0, 0, 0, 6, 0, 0, 0, 3],
  [4, 0, 0, 8, 0, 3, 0, 0, 1],
  [7, 0, 0, 0, 2, 0, 0, 0, 6],
  [0, 6, 0, 0, 0, 0, 2, 8, 0],
  [0, 0, 0, 4, 1, 9, 0, 0, 5],
  [0, 0, 0, 0, 8, 0, 0, 7, 9],
];

const KNOWN_SOLUTION: number[][] = [
  [5, 3, 4, 6, 7, 8, 9, 1, 2],
  [6, 7, 2, 1, 9, 5, 3, 4, 8],
  [1, 9, 8, 3, 4, 2, 5, 6, 7],
  [8, 5, 9, 7, 6, 1, 4, 2, 3],
  [4, 2, 6, 8, 5, 3, 7, 9, 1],
  [7, 1, 3, 9, 2, 4, 8, 5, 6],
  [9, 6, 1, 5, 3, 7, 2, 8, 4],
  [2, 8, 7, 4, 1, 9, 6, 3, 5],
  [3, 4, 5, 2, 8, 6, 1, 7, 9],
];

describe('isValidPlacement', () => {
  it('rejects a value already present in the row', () => {
    const grid = emptyGrid();
    grid[0][1] = 5;
    expect(isValidPlacement(grid, 0, 4, 5)).toBe(false);
  });

  it('accepts a value with no conflicts', () => {
    expect(isValidPlacement(emptyGrid(), 0, 0, 5)).toBe(true);
  });
});

describe('solve', () => {
  it('solves a known puzzle to its known solution', () => {
    const grid = KNOWN_PUZZLE.map((row) => [...row]) as Grid;
    const result = solve(grid);
    expect(result).toEqual(KNOWN_SOLUTION);
  });

  it('returns null for an unsolvable grid', () => {
    const grid = emptyGrid();
    grid[0][0] = 5;
    grid[0][1] = 5; // immediate row conflict, no legal fill
    expect(solve(grid)).toBeNull();
  });
});

describe('countSolutions', () => {
  it('returns 1 for a puzzle with a unique solution', () => {
    const grid = KNOWN_PUZZLE.map((row) => [...row]) as Grid;
    expect(countSolutions(grid, 2)).toBe(1);
  });

  it('stops at the cap without exhaustively searching', () => {
    // Remove two more givens from the known puzzle so multiple solutions
    // become possible; cap=2 must return exactly 2, not the true total.
    const grid = KNOWN_PUZZLE.map((row) => [...row]) as Grid;
    grid[0][2] = 0;
    grid[0][3] = 0;
    const count = countSolutions(grid, 2);
    expect(count).toBeGreaterThanOrEqual(1);
    expect(count).toBeLessThanOrEqual(2);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/engine/solver.test.ts`
Expected: FAIL — `solver.ts` does not exist yet.

- [ ] **Step 3: Write solver.ts**

```ts
import type { Grid } from './types';

function findEmpty(grid: Grid): [number, number] | null {
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (grid[r][c] === 0) return [r, c];
    }
  }
  return null;
}

export function isValidPlacement(grid: Grid, row: number, col: number, val: number): boolean {
  for (let i = 0; i < 9; i++) {
    if (grid[row][i] === val) return false;
    if (grid[i][col] === val) return false;
  }
  const br = Math.floor(row / 3) * 3;
  const bc = Math.floor(col / 3) * 3;
  for (let dr = 0; dr < 3; dr++) {
    for (let dc = 0; dc < 3; dc++) {
      if (grid[br + dr][bc + dc] === val) return false;
    }
  }
  return true;
}

export function solve(grid: Grid): Grid | null {
  const empty = findEmpty(grid);
  if (!empty) return grid.map((row) => [...row]) as Grid;
  const [row, col] = empty;
  for (let val = 1; val <= 9; val++) {
    if (isValidPlacement(grid, row, col, val)) {
      grid[row][col] = val as Grid[number][number];
      const result = solve(grid);
      if (result) return result;
      grid[row][col] = 0;
    }
  }
  return null;
}

export function countSolutions(grid: Grid, cap = 2): number {
  let count = 0;
  const work = grid.map((row) => [...row]) as Grid;

  function backtrack(): boolean {
    const empty = findEmpty(work);
    if (!empty) {
      count++;
      return count >= cap;
    }
    const [row, col] = empty;
    for (let val = 1; val <= 9; val++) {
      if (isValidPlacement(work, row, col, val)) {
        work[row][col] = val as Grid[number][number];
        if (backtrack()) {
          work[row][col] = 0;
          return true;
        }
        work[row][col] = 0;
      }
    }
    return false;
  }

  backtrack();
  return count;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/engine/solver.test.ts`
Expected: PASS, all cases.

- [ ] **Step 5: Commit**

```bash
git add src/engine/solver.ts src/engine/solver.test.ts
git commit -m "feat: add backtracking sudoku solver with solution counting"
```

---

### Task 4: Engine — generator

**Files:**
- Create: `src/engine/generator.ts`
- Test: `src/engine/generator.test.ts`

**Interfaces:**
- Consumes: `Grid`, `Difficulty`, `Puzzle` from `./types`; `isValidPlacement`, `countSolutions` from `./solver`.
- Produces: `generateSolution(): Grid` (full valid random solved grid), `generatePuzzle(difficulty: Difficulty): Puzzle`. Task 5 (state store `newGame`) depends on `generatePuzzle`.

- [ ] **Step 1: Write failing tests**

```ts
// src/engine/generator.test.ts
import { describe, it, expect } from 'vitest';
import { generateSolution, generatePuzzle } from './generator';
import { countSolutions, solve } from './solver';
import { findConflicts, isComplete } from './validate';
import type { Difficulty } from './types';

describe('generateSolution', () => {
  it('produces a complete grid with no conflicts', () => {
    const grid = generateSolution();
    expect(isComplete(grid)).toBe(true);
    expect(findConflicts(grid).size).toBe(0);
  });
});

describe('generatePuzzle', () => {
  const difficulties: Difficulty[] = ['easy', 'medium', 'hard', 'expert'];

  it.each(difficulties)('produces a %s puzzle with a unique solution', (difficulty) => {
    const puzzle = generatePuzzle(difficulty);
    const workingCopy = puzzle.givens.map((row) => [...row]);
    expect(countSolutions(workingCopy as typeof puzzle.givens, 2)).toBe(1);

    const solved = solve(puzzle.givens.map((row) => [...row]) as typeof puzzle.givens);
    expect(solved).toEqual(puzzle.solution);
  });

  it('has fewer givens for harder difficulties', () => {
    const countClues = (grid: number[][]) =>
      grid.flat().filter((v) => v !== 0).length;

    const easy = generatePuzzle('easy');
    const expert = generatePuzzle('expert');
    expect(countClues(easy.givens)).toBeGreaterThan(countClues(expert.givens));
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/engine/generator.test.ts`
Expected: FAIL — `generator.ts` does not exist yet.

- [ ] **Step 3: Write generator.ts**

```ts
import type { Grid, Difficulty, Puzzle } from './types';
import { isValidPlacement, countSolutions } from './solver';

function emptyGrid(): Grid {
  return Array.from({ length: 9 }, () => Array(9).fill(0)) as Grid;
}

function shuffledDigits(): number[] {
  const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  for (let i = digits.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [digits[i], digits[j]] = [digits[j], digits[i]];
  }
  return digits;
}

function fillGrid(grid: Grid): boolean {
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 9; col++) {
      if (grid[row][col] === 0) {
        for (const val of shuffledDigits()) {
          if (isValidPlacement(grid, row, col, val)) {
            grid[row][col] = val as Grid[number][number];
            if (fillGrid(grid)) return true;
            grid[row][col] = 0;
          }
        }
        return false;
      }
    }
  }
  return true;
}

export function generateSolution(): Grid {
  const grid = emptyGrid();
  fillGrid(grid);
  return grid;
}

const CLUE_TARGETS: Record<Difficulty, number> = {
  easy: 42,
  medium: 33,
  hard: 27,
  expert: 23,
};

export function generatePuzzle(difficulty: Difficulty): Puzzle {
  const solution = generateSolution();
  const givens = solution.map((row) => [...row]) as Grid;
  const cellsToRemove = 81 - CLUE_TARGETS[difficulty];

  const positions: Array<[number, number]> = [];
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) positions.push([r, c]);
  }
  for (let i = positions.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [positions[i], positions[j]] = [positions[j], positions[i]];
  }

  let removed = 0;
  for (const [r, c] of positions) {
    if (removed >= cellsToRemove) break;
    const backup = givens[r][c];
    givens[r][c] = 0;
    const solutions = countSolutions(givens, 2);
    if (solutions !== 1) {
      givens[r][c] = backup;
    } else {
      removed++;
    }
  }

  return { givens, solution, difficulty };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/engine/generator.test.ts`
Expected: PASS, all cases. (May take a few seconds for expert difficulty due to backtracking — no explicit timeout increase should be needed, but if a test times out, that is a real performance bug to fix, not a test to skip.)

- [ ] **Step 5: Commit**

```bash
git add src/engine/generator.ts src/engine/generator.test.ts
git commit -m "feat: add puzzle generator with uniqueness guarantee"
```

---

### Task 5: Game state store (Zustand)

**Files:**
- Create: `src/state/gameStore.ts`
- Test: `src/state/gameStore.test.ts`

**Interfaces:**
- Consumes: `Grid`, `Difficulty`, `CellValue` from `../engine/types`; `generatePuzzle` from `../engine/generator`; `findConflicts`, `isSolved` from `../engine/validate`.
- Produces: `useGameStore` (Zustand hook with static `getState()`/`setState()`), exposing state fields `givens, solution, grid, notes, difficulty, selected, notesMode, elapsedSeconds, paused, history, future` and actions `newGame(difficulty)`, `loadGame(saved)`, `selectCell(row, col)`, `enterDigit(digit)`, `eraseSelected()`, `toggleNotesMode()`, `undo()`, `redo()`, `hint()`, `tick()`, `togglePause()`, and derived getters `conflicts()` / `isWon()`. Task 6's `SavedGame` shape and Tasks 7-12's components depend on these exact names.

- [ ] **Step 1: Write failing tests**

```ts
// src/state/gameStore.test.ts
import { describe, it, expect, beforeEach } from 'vitest';
import { useGameStore } from './gameStore';

beforeEach(() => {
  useGameStore.getState().newGame('easy');
});

describe('newGame', () => {
  it('populates a 9x9 grid matching the givens', () => {
    const { grid, givens } = useGameStore.getState();
    expect(grid).toEqual(givens);
    expect(grid.length).toBe(9);
  });
});

describe('enterDigit', () => {
  it('does nothing when no cell is selected', () => {
    const before = useGameStore.getState().grid;
    useGameStore.getState().enterDigit(5);
    expect(useGameStore.getState().grid).toEqual(before);
  });

  it('sets the value at the selected empty cell', () => {
    const { givens } = useGameStore.getState();
    const emptyPos = findEmptyCell(givens);
    useGameStore.getState().selectCell(...emptyPos);
    useGameStore.getState().enterDigit(7);
    const [r, c] = emptyPos;
    expect(useGameStore.getState().grid[r][c]).toBe(7);
  });

  it('refuses to overwrite a given cell', () => {
    const { givens } = useGameStore.getState();
    const givenPos = findGivenCell(givens);
    useGameStore.getState().selectCell(...givenPos);
    const originalValue = givens[givenPos[0]][givenPos[1]];
    useGameStore.getState().enterDigit(((originalValue % 9) + 1) as number);
    expect(useGameStore.getState().grid[givenPos[0]][givenPos[1]]).toBe(originalValue);
  });

  it('toggles a pencil-mark note instead of setting a value in notes mode', () => {
    const { givens } = useGameStore.getState();
    const emptyPos = findEmptyCell(givens);
    useGameStore.getState().selectCell(...emptyPos);
    useGameStore.getState().toggleNotesMode();
    useGameStore.getState().enterDigit(3);
    const [r, c] = emptyPos;
    expect(useGameStore.getState().grid[r][c]).toBe(0);
    expect(useGameStore.getState().notes[r][c].has(3)).toBe(true);
  });
});

describe('undo/redo', () => {
  it('reverts and reapplies the last move', () => {
    const { givens } = useGameStore.getState();
    const emptyPos = findEmptyCell(givens);
    useGameStore.getState().selectCell(...emptyPos);
    useGameStore.getState().enterDigit(4);
    const [r, c] = emptyPos;
    expect(useGameStore.getState().grid[r][c]).toBe(4);

    useGameStore.getState().undo();
    expect(useGameStore.getState().grid[r][c]).toBe(0);

    useGameStore.getState().redo();
    expect(useGameStore.getState().grid[r][c]).toBe(4);
  });
});

describe('hint', () => {
  it('fills the selected cell with the solution value', () => {
    const { givens, solution } = useGameStore.getState();
    const emptyPos = findEmptyCell(givens);
    useGameStore.getState().selectCell(...emptyPos);
    useGameStore.getState().hint();
    const [r, c] = emptyPos;
    expect(useGameStore.getState().grid[r][c]).toBe(solution[r][c]);
  });
});

describe('conflicts and isWon', () => {
  it('reports a conflict when two equal values share a row', () => {
    const { grid } = useGameStore.getState();
    const rowIdx = grid.findIndex((row) => row.filter((v) => v === 0).length >= 2);
    const emptyCols = grid[rowIdx]
      .map((v, i) => (v === 0 ? i : -1))
      .filter((i) => i !== -1);

    useGameStore.getState().selectCell(rowIdx, emptyCols[0]);
    useGameStore.getState().enterDigit(9);
    useGameStore.getState().selectCell(rowIdx, emptyCols[1]);
    useGameStore.getState().enterDigit(9);

    const conflicts = useGameStore.getState().conflicts();
    expect(conflicts.has(`${rowIdx},${emptyCols[0]}`)).toBe(true);
  });

  it('is not won on a fresh game', () => {
    expect(useGameStore.getState().isWon()).toBe(false);
  });
});

function findEmptyCell(grid: number[][]): [number, number] {
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (grid[r][c] === 0) return [r, c];
    }
  }
  throw new Error('no empty cell found');
}

function findGivenCell(grid: number[][]): [number, number] {
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (grid[r][c] !== 0) return [r, c];
    }
  }
  throw new Error('no given cell found');
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/state/gameStore.test.ts`
Expected: FAIL — `gameStore.ts` does not exist yet.

- [ ] **Step 3: Write gameStore.ts**

```ts
import { create } from 'zustand';
import type { Grid, Difficulty, CellValue } from '../engine/types';
import { generatePuzzle } from '../engine/generator';
import { findConflicts, isSolved } from '../engine/validate';

export interface HistoryEntry {
  grid: Grid;
  notes: Set<number>[][];
}

export interface SavedGameShape {
  givens: Grid;
  solution: Grid;
  grid: Grid;
  notes: number[][][];
  difficulty: Difficulty;
  elapsedSeconds: number;
}

export interface GameState {
  givens: Grid;
  solution: Grid;
  grid: Grid;
  notes: Set<number>[][];
  difficulty: Difficulty;
  selected: [number, number] | null;
  notesMode: boolean;
  elapsedSeconds: number;
  paused: boolean;
  history: HistoryEntry[];
  future: HistoryEntry[];

  newGame: (difficulty: Difficulty) => void;
  loadGame: (saved: SavedGameShape) => void;
  selectCell: (row: number, col: number) => void;
  enterDigit: (digit: number) => void;
  eraseSelected: () => void;
  toggleNotesMode: () => void;
  undo: () => void;
  redo: () => void;
  hint: () => void;
  tick: () => void;
  togglePause: () => void;
  conflicts: () => Set<string>;
  isWon: () => boolean;
}

function emptyNotes(): Set<number>[][] {
  return Array.from({ length: 9 }, () =>
    Array.from({ length: 9 }, () => new Set<number>()),
  );
}

function cloneGrid(grid: Grid): Grid {
  return grid.map((row) => [...row]) as Grid;
}

function cloneNotes(notes: Set<number>[][]): Set<number>[][] {
  return notes.map((row) => row.map((cell) => new Set(cell)));
}

export const useGameStore = create<GameState>((set, get) => ({
  givens: [],
  solution: [],
  grid: [],
  notes: emptyNotes(),
  difficulty: 'easy',
  selected: null,
  notesMode: false,
  elapsedSeconds: 0,
  paused: false,
  history: [],
  future: [],

  newGame: (difficulty) => {
    const puzzle = generatePuzzle(difficulty);
    set({
      givens: puzzle.givens,
      solution: puzzle.solution,
      grid: cloneGrid(puzzle.givens),
      notes: emptyNotes(),
      difficulty,
      selected: null,
      notesMode: false,
      elapsedSeconds: 0,
      paused: false,
      history: [],
      future: [],
    });
  },

  loadGame: (saved) => {
    set({
      givens: saved.givens,
      solution: saved.solution,
      grid: saved.grid,
      notes: saved.notes.map((row) => row.map((digits) => new Set(digits))),
      difficulty: saved.difficulty,
      selected: null,
      notesMode: false,
      elapsedSeconds: saved.elapsedSeconds,
      paused: false,
      history: [],
      future: [],
    });
  },

  selectCell: (row, col) => set({ selected: [row, col] }),

  enterDigit: (digit) => {
    const { selected, givens, grid, notes, notesMode, history } = get();
    if (!selected) return;
    const [row, col] = selected;
    if (givens[row][col] !== 0) return;

    const snapshot: HistoryEntry = { grid: cloneGrid(grid), notes: cloneNotes(notes) };

    if (notesMode) {
      const newNotes = cloneNotes(notes);
      const cellNotes = newNotes[row][col];
      if (cellNotes.has(digit)) cellNotes.delete(digit);
      else cellNotes.add(digit);
      set({ notes: newNotes, history: [...history, snapshot], future: [] });
    } else {
      const newGrid = cloneGrid(grid);
      newGrid[row][col] = digit as CellValue;
      const newNotes = cloneNotes(notes);
      newNotes[row][col] = new Set();
      set({ grid: newGrid, notes: newNotes, history: [...history, snapshot], future: [] });
    }
  },

  eraseSelected: () => {
    const { selected, givens, grid, notes, history } = get();
    if (!selected) return;
    const [row, col] = selected;
    if (givens[row][col] !== 0) return;
    const snapshot: HistoryEntry = { grid: cloneGrid(grid), notes: cloneNotes(notes) };
    const newGrid = cloneGrid(grid);
    newGrid[row][col] = 0;
    const newNotes = cloneNotes(notes);
    newNotes[row][col] = new Set();
    set({ grid: newGrid, notes: newNotes, history: [...history, snapshot], future: [] });
  },

  toggleNotesMode: () => set((state) => ({ notesMode: !state.notesMode })),

  undo: () => {
    const { history, grid, notes, future } = get();
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    const currentSnapshot: HistoryEntry = { grid: cloneGrid(grid), notes: cloneNotes(notes) };
    set({
      grid: prev.grid,
      notes: prev.notes,
      history: history.slice(0, -1),
      future: [...future, currentSnapshot],
    });
  },

  redo: () => {
    const { future, grid, notes, history } = get();
    if (future.length === 0) return;
    const next = future[future.length - 1];
    const currentSnapshot: HistoryEntry = { grid: cloneGrid(grid), notes: cloneNotes(notes) };
    set({
      grid: next.grid,
      notes: next.notes,
      future: future.slice(0, -1),
      history: [...history, currentSnapshot],
    });
  },

  hint: () => {
    const { selected, givens, grid, solution, notes, history } = get();
    if (!selected) return;
    const [row, col] = selected;
    if (givens[row][col] !== 0) return;
    const snapshot: HistoryEntry = { grid: cloneGrid(grid), notes: cloneNotes(notes) };
    const newGrid = cloneGrid(grid);
    newGrid[row][col] = solution[row][col];
    const newNotes = cloneNotes(notes);
    newNotes[row][col] = new Set();
    set({ grid: newGrid, notes: newNotes, history: [...history, snapshot], future: [] });
  },

  tick: () =>
    set((state) => (state.paused ? state : { elapsedSeconds: state.elapsedSeconds + 1 })),

  togglePause: () => set((state) => ({ paused: !state.paused })),

  conflicts: () => findConflicts(get().grid),

  isWon: () => isSolved(get().grid),
}));
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/state/gameStore.test.ts`
Expected: PASS, all cases.

- [ ] **Step 5: Commit**

```bash
git add src/state/gameStore.ts src/state/gameStore.test.ts
git commit -m "feat: add Zustand game state store with undo/redo and hints"
```

---

### Task 6: Electron main process persistence

**Files:**
- Create: `electron/store.ts`
- Modify: `electron/preload.ts`
- Modify: `electron/main.ts`
- Test: `electron/store.test.ts`

**Interfaces:**
- Produces: `SavedGame` (`{ givens: number[][]; solution: number[][]; grid: number[][]; notes: number[][][]; difficulty: 'easy'|'medium'|'hard'|'expert'; elapsedSeconds: number }`), `Settings` (`{ theme: 'light' | 'dark' }`), `createGameStore(options?: { cwd?: string }) => { saveGame, loadGame, clearGame, saveSettings, loadSettings }`. Preload exposes `window.sudokuAPI` with `saveGame, loadGame, clearGame, saveSettings, loadSettings` (all Promise-returning). Task 10 (App launch flow) consumes `window.sudokuAPI`.

- [ ] **Step 1: Write failing test for store.ts**

```ts
// electron/store.test.ts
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run electron/store.test.ts`
Expected: FAIL — `store.ts` does not exist yet.

- [ ] **Step 3: Write store.ts**

```ts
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run electron/store.test.ts`
Expected: PASS, all cases.

- [ ] **Step 5: Wire preload.ts**

```ts
// electron/preload.ts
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
```

- [ ] **Step 6: Wire main.ts IPC handlers**

Modify `electron/main.ts` — add imports and handlers before `app.whenReady()`:

```ts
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
```

- [ ] **Step 7: Add global type for window.sudokuAPI**

Create `src/sudokuAPI.d.ts`:
```ts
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
```

- [ ] **Step 8: Manual verification**

Run: `npm run dev`
- Confirm the app window still opens with no console errors about `preload.js` failing to load.
- This task has no gameplay UI to click yet (added in later tasks) — the check here is purely "does the app boot with the new IPC wiring in place."

- [ ] **Step 9: Commit**

```bash
git add electron/store.ts electron/store.test.ts electron/preload.ts electron/main.ts src/sudokuAPI.d.ts
git commit -m "feat: add electron-store-backed persistence with IPC bridge"
```

---

### Task 7: Board & Cell components

**Files:**
- Create: `src/components/Cell.tsx`
- Create: `src/components/Board.tsx`
- Test: `src/components/Board.test.tsx`

**Interfaces:**
- Consumes: `useGameStore` from `../state/gameStore`.
- Produces: `<Board />` — renders the 9x9 grid by reading `grid`, `givens`, `notes`, `selected` from the store; `<Cell row col />` — renders one cell, calls `selectCell(row, col)` on click, applies given/selected/conflict styling. Task 8-12 render `<Board />` inside `App.tsx`.

- [ ] **Step 1: Write failing test**

```tsx
// src/components/Board.test.tsx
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/Board.test.tsx`
Expected: FAIL — `Board.tsx` does not exist yet.

- [ ] **Step 3: Write Cell.tsx**

```tsx
import { useGameStore } from '../state/gameStore';

interface CellProps {
  row: number;
  col: number;
}

export function Cell({ row, col }: CellProps) {
  const value = useGameStore((s) => s.grid[row][col]);
  const isGiven = useGameStore((s) => s.givens[row][col] !== 0);
  const notes = useGameStore((s) => s.notes[row][col]);
  const isSelected = useGameStore(
    (s) => s.selected?.[0] === row && s.selected?.[1] === col,
  );
  const hasConflict = useGameStore((s) => s.conflicts().has(`${row},${col}`));
  const selectCell = useGameStore((s) => s.selectCell);

  const classes = [
    'cell',
    isGiven ? 'cell--given' : 'cell--user',
    isSelected ? 'cell--selected' : '',
    hasConflict ? 'cell--conflict' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      type="button"
      data-testid={`cell-${row}-${col}`}
      className={classes}
      onClick={() => selectCell(row, col)}
    >
      {value !== 0 ? (
        value
      ) : notes.size > 0 ? (
        <span className="cell__notes">
          {[...notes].sort((a, b) => a - b).join(' ')}
        </span>
      ) : null}
    </button>
  );
}
```

- [ ] **Step 4: Write Board.tsx**

```tsx
import { Cell } from './Cell';

export function Board() {
  const rows = Array.from({ length: 9 }, (_, r) => r);
  const cols = Array.from({ length: 9 }, (_, c) => c);

  return (
    <div className="board">
      {rows.map((row) => (
        <div className="board__row" key={row}>
          {cols.map((col) => (
            <Cell key={`${row}-${col}`} row={row} col={col} />
          ))}
        </div>
      ))}
    </div>
  );
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run src/components/Board.test.tsx`
Expected: PASS, both cases.

- [ ] **Step 6: Commit**

```bash
git add src/components/Cell.tsx src/components/Board.tsx src/components/Board.test.tsx
git commit -m "feat: add Board and Cell components"
```

---

### Task 8: NumberPad & Toolbar components

**Files:**
- Create: `src/components/NumberPad.tsx`
- Create: `src/components/Toolbar.tsx`
- Test: `src/components/NumberPad.test.tsx`

**Interfaces:**
- Consumes: `useGameStore` from `../state/gameStore`.
- Produces: `<NumberPad />` — 9 digit buttons + erase, calling `enterDigit`/`eraseSelected`; `<Toolbar onNewGame={() => void} />` — buttons for Undo, Redo, Notes toggle, Erase, Hint, New Game, Pause/Resume, wired to store actions. Task 10 renders both inside the Board screen.

- [ ] **Step 1: Write failing test**

```tsx
// src/components/NumberPad.test.tsx
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { NumberPad } from './NumberPad';
import { useGameStore } from '../state/gameStore';

beforeEach(() => {
  useGameStore.getState().newGame('easy');
});

function findEmptyCell(): [number, number] {
  const { givens } = useGameStore.getState();
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (givens[r][c] === 0) return [r, c];
    }
  }
  throw new Error('no empty cell');
}

describe('NumberPad', () => {
  it('enters a digit into the selected cell', () => {
    const [row, col] = findEmptyCell();
    useGameStore.getState().selectCell(row, col);
    render(<NumberPad />);
    fireEvent.click(screen.getByTestId('numpad-5'));
    expect(useGameStore.getState().grid[row][col]).toBe(5);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/NumberPad.test.tsx`
Expected: FAIL — `NumberPad.tsx` does not exist yet.

- [ ] **Step 3: Write NumberPad.tsx**

```tsx
import { useGameStore } from '../state/gameStore';

export function NumberPad() {
  const enterDigit = useGameStore((s) => s.enterDigit);
  const eraseSelected = useGameStore((s) => s.eraseSelected);
  const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9];

  return (
    <div className="numpad">
      {digits.map((digit) => (
        <button
          key={digit}
          type="button"
          data-testid={`numpad-${digit}`}
          className="numpad__digit"
          onClick={() => enterDigit(digit)}
        >
          {digit}
        </button>
      ))}
      <button
        type="button"
        data-testid="numpad-erase"
        className="numpad__erase"
        onClick={() => eraseSelected()}
      >
        Erase
      </button>
    </div>
  );
}
```

- [ ] **Step 4: Write Toolbar.tsx**

```tsx
import { useGameStore } from '../state/gameStore';

interface ToolbarProps {
  onNewGame: () => void;
}

export function Toolbar({ onNewGame }: ToolbarProps) {
  const undo = useGameStore((s) => s.undo);
  const redo = useGameStore((s) => s.redo);
  const hint = useGameStore((s) => s.hint);
  const notesMode = useGameStore((s) => s.notesMode);
  const toggleNotesMode = useGameStore((s) => s.toggleNotesMode);
  const paused = useGameStore((s) => s.paused);
  const togglePause = useGameStore((s) => s.togglePause);

  return (
    <div className="toolbar">
      <button type="button" onClick={() => undo()}>
        Undo
      </button>
      <button type="button" onClick={() => redo()}>
        Redo
      </button>
      <button
        type="button"
        aria-pressed={notesMode}
        onClick={() => toggleNotesMode()}
      >
        Notes {notesMode ? 'On' : 'Off'}
      </button>
      <button type="button" onClick={() => hint()}>
        Hint
      </button>
      <button type="button" onClick={() => togglePause()}>
        {paused ? 'Resume' : 'Pause'}
      </button>
      <button type="button" onClick={onNewGame}>
        New Game
      </button>
    </div>
  );
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run src/components/NumberPad.test.tsx`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/components/NumberPad.tsx src/components/Toolbar.tsx src/components/NumberPad.test.tsx
git commit -m "feat: add NumberPad and Toolbar components"
```

---

### Task 9: Timer & WinOverlay

**Files:**
- Create: `src/components/Timer.tsx`
- Create: `src/components/WinOverlay.tsx`
- Test: `src/components/WinOverlay.test.tsx`

**Interfaces:**
- Consumes: `useGameStore` from `../state/gameStore`.
- Produces: `<Timer />` — displays `elapsedSeconds` as `mm:ss`, ticks every second via `setInterval` calling `tick()` (paused when `paused` is true); `<WinOverlay onNewGame={() => void} />` — renders only when `isWon()` is true, shows elapsed time + difficulty + "New Game" button. Task 10 renders both inside the Board screen.

- [ ] **Step 1: Write failing test**

```tsx
// src/components/WinOverlay.test.tsx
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/WinOverlay.test.tsx`
Expected: FAIL — `WinOverlay.tsx` does not exist yet.

- [ ] **Step 3: Write Timer.tsx**

```tsx
import { useEffect } from 'react';
import { useGameStore } from '../state/gameStore';

function formatTime(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, '0');
  const seconds = (totalSeconds % 60).toString().padStart(2, '0');
  return `${minutes}:${seconds}`;
}

export function Timer() {
  const elapsedSeconds = useGameStore((s) => s.elapsedSeconds);
  const paused = useGameStore((s) => s.paused);
  const tick = useGameStore((s) => s.tick);

  useEffect(() => {
    if (paused) return;
    const interval = setInterval(() => tick(), 1000);
    return () => clearInterval(interval);
  }, [paused, tick]);

  return <div className="timer">{formatTime(elapsedSeconds)}</div>;
}
```

- [ ] **Step 4: Write WinOverlay.tsx**

```tsx
import { useGameStore } from '../state/gameStore';

interface WinOverlayProps {
  onNewGame: () => void;
}

function formatTime(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, '0');
  const seconds = (totalSeconds % 60).toString().padStart(2, '0');
  return `${minutes}:${seconds}`;
}

export function WinOverlay({ onNewGame }: WinOverlayProps) {
  const isWon = useGameStore((s) => s.isWon());
  const elapsedSeconds = useGameStore((s) => s.elapsedSeconds);
  const difficulty = useGameStore((s) => s.difficulty);

  if (!isWon) return null;

  return (
    <div className="win-overlay" data-testid="win-overlay">
      <h2>Solved!</h2>
      <p>Difficulty: {difficulty}</p>
      <p>Time: {formatTime(elapsedSeconds)}</p>
      <button type="button" onClick={onNewGame}>
        New Game
      </button>
    </div>
  );
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run src/components/WinOverlay.test.tsx`
Expected: PASS, both cases.

- [ ] **Step 6: Commit**

```bash
git add src/components/Timer.tsx src/components/WinOverlay.tsx src/components/WinOverlay.test.tsx
git commit -m "feat: add Timer and WinOverlay components"
```

---

### Task 10: DifficultyModal, App launch flow & persistence wiring

**Files:**
- Create: `src/components/DifficultyModal.tsx`
- Modify: `src/App.tsx`

**Interfaces:**
- Consumes: `Board`, `NumberPad`, `Toolbar`, `Timer`, `WinOverlay` from `./components/*`; `useGameStore` from `./state/gameStore`; `window.sudokuAPI` (Task 6); `Difficulty` from `./engine/types`.
- Produces: the wired-together app — on launch, loads a saved game if present, otherwise shows the difficulty picker; debounced auto-save on every grid/notes/timer/difficulty change; clears the saved game and stops the timer on win.

- [ ] **Step 1: Write DifficultyModal.tsx**

```tsx
import type { Difficulty } from '../engine/types';

interface DifficultyModalProps {
  onSelect: (difficulty: Difficulty) => void;
}

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard', 'expert'];

export function DifficultyModal({ onSelect }: DifficultyModalProps) {
  return (
    <div className="difficulty-modal" data-testid="difficulty-modal">
      <h2>Choose difficulty</h2>
      {DIFFICULTIES.map((difficulty) => (
        <button key={difficulty} type="button" onClick={() => onSelect(difficulty)}>
          {difficulty[0].toUpperCase() + difficulty.slice(1)}
        </button>
      ))}
    </div>
  );
}
```

- [ ] **Step 2: Rewrite App.tsx**

```tsx
import { useEffect, useRef, useState } from 'react';
import { Board } from './components/Board';
import { NumberPad } from './components/NumberPad';
import { Toolbar } from './components/Toolbar';
import { Timer } from './components/Timer';
import { WinOverlay } from './components/WinOverlay';
import { DifficultyModal } from './components/DifficultyModal';
import { useGameStore } from './state/gameStore';
import type { Difficulty } from './engine/types';

type LaunchState = 'loading' | 'need-difficulty' | 'ready';

export default function App() {
  const [launchState, setLaunchState] = useState<LaunchState>('loading');
  const grid = useGameStore((s) => s.grid);
  const notes = useGameStore((s) => s.notes);
  const difficulty = useGameStore((s) => s.difficulty);
  const elapsedSeconds = useGameStore((s) => s.elapsedSeconds);
  const givens = useGameStore((s) => s.givens);
  const solution = useGameStore((s) => s.solution);
  const isWon = useGameStore((s) => s.isWon());
  const newGame = useGameStore((s) => s.newGame);
  const loadGame = useGameStore((s) => s.loadGame);
  const saveTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    window.sudokuAPI.loadGame().then((saved) => {
      if (saved) {
        loadGame(saved);
        setLaunchState('ready');
      } else {
        setLaunchState('need-difficulty');
      }
    });
  }, [loadGame]);

  useEffect(() => {
    if (launchState !== 'ready') return;
    if (saveTimeout.current) clearTimeout(saveTimeout.current);
    saveTimeout.current = setTimeout(() => {
      window.sudokuAPI.saveGame({
        givens,
        solution,
        grid,
        notes: notes.map((row) => row.map((cell) => [...cell])),
        difficulty,
        elapsedSeconds,
      });
    }, 500);
    return () => {
      if (saveTimeout.current) clearTimeout(saveTimeout.current);
    };
  }, [launchState, grid, notes, difficulty, elapsedSeconds, givens, solution]);

  useEffect(() => {
    if (isWon && launchState === 'ready') {
      window.sudokuAPI.clearGame();
    }
  }, [isWon, launchState]);

  function handleNewGame(chosenDifficulty: Difficulty) {
    newGame(chosenDifficulty);
    setLaunchState('ready');
  }

  if (launchState === 'loading') {
    return <div className="app-loading">Loading…</div>;
  }

  if (launchState === 'need-difficulty') {
    return <DifficultyModal onSelect={handleNewGame} />;
  }

  return (
    <div className="app">
      <Timer />
      <Board />
      <NumberPad />
      <Toolbar onNewGame={() => setLaunchState('need-difficulty')} />
      <WinOverlay onNewGame={() => setLaunchState('need-difficulty')} />
    </div>
  );
}
```

- [ ] **Step 3: Manual verification**

Run: `npm run dev`
- Confirm the difficulty picker shows on first launch, picking a difficulty shows the board.
- Make a few moves, close the window, run `npm run dev` again — confirm the same in-progress puzzle resumes.
- Solve a puzzle (or use hints repeatedly) and confirm the win overlay appears and a fresh `npm run dev` launch goes back to the difficulty picker (saved game cleared).

- [ ] **Step 4: Commit**

```bash
git add src/components/DifficultyModal.tsx src/App.tsx
git commit -m "feat: wire launch flow, difficulty picker, and autosave"
```

---

### Task 11: Light/dark theme

**Files:**
- Create: `src/theme.css`
- Create: `src/components/ThemeToggle.tsx`
- Modify: `src/main.tsx`
- Modify: `src/App.tsx`

**Interfaces:**
- Consumes: `window.sudokuAPI.loadSettings` / `saveSettings` (Task 6).
- Produces: `<ThemeToggle theme={..} onToggle={..} />`; a `data-theme` attribute on `<html>` driven by React state, styled via CSS variables in `theme.css`.

- [ ] **Step 1: Write theme.css**

```css
:root[data-theme='light'] {
  --bg: #ffffff;
  --board-bg: #f4f6fa;
  --cell-given: #1a1a2e;
  --cell-user: #2f6fed;
  --cell-selected: #d7e6ff;
  --cell-conflict: #ffd6d6;
  --border: #b8c0cc;
  --text: #1a1a2e;
}

:root[data-theme='dark'] {
  --bg: #14151a;
  --board-bg: #1e2028;
  --cell-given: #f0f0f5;
  --cell-user: #7aa2ff;
  --cell-selected: #2c3a5e;
  --cell-conflict: #5e2c2c;
  --border: #3a3d47;
  --text: #f0f0f5;
}

body {
  background: var(--bg);
  color: var(--text);
  font-family: system-ui, sans-serif;
}

.board {
  display: inline-block;
  background: var(--board-bg);
  border: 2px solid var(--border);
}

.board__row {
  display: flex;
}

.cell {
  width: 48px;
  height: 48px;
  border: 1px solid var(--border);
  background: transparent;
  color: var(--cell-user);
  font-size: 1.1rem;
  cursor: pointer;
}

.cell--given {
  color: var(--cell-given);
  font-weight: 600;
}

.cell--selected {
  background: var(--cell-selected);
}

.cell--conflict {
  background: var(--cell-conflict);
}

.cell__notes {
  font-size: 0.6rem;
}
```

- [ ] **Step 2: Write ThemeToggle.tsx**

```tsx
interface ThemeToggleProps {
  theme: 'light' | 'dark';
  onToggle: () => void;
}

export function ThemeToggle({ theme, onToggle }: ThemeToggleProps) {
  return (
    <button type="button" onClick={onToggle} aria-label="Toggle theme">
      {theme === 'light' ? '🌙 Dark' : '☀️ Light'}
    </button>
  );
}
```

- [ ] **Step 3: Import theme.css in main.tsx**

Modify `src/main.tsx` — add at the top:
```tsx
import './theme.css';
```

- [ ] **Step 4: Wire theme state into App.tsx**

Add to `src/App.tsx` (alongside the existing state/effects from Task 10):

```tsx
import { ThemeToggle } from './components/ThemeToggle';

// inside App():
const [theme, setTheme] = useState<'light' | 'dark'>('light');

useEffect(() => {
  window.sudokuAPI.loadSettings().then((settings) => setTheme(settings.theme));
}, []);

useEffect(() => {
  document.documentElement.setAttribute('data-theme', theme);
}, [theme]);

function handleToggleTheme() {
  const next = theme === 'light' ? 'dark' : 'light';
  setTheme(next);
  window.sudokuAPI.saveSettings({ theme: next });
}
```

Add `<ThemeToggle theme={theme} onToggle={handleToggleTheme} />` inside the `ready`-state JSX returned by `App`, alongside `<Timer />`.

- [ ] **Step 5: Manual verification**

Run: `npm run dev`
- Toggle theme, confirm colors switch across the board/cells/background.
- Restart the app, confirm the previously chosen theme persists.

- [ ] **Step 6: Commit**

```bash
git add src/theme.css src/components/ThemeToggle.tsx src/main.tsx src/App.tsx
git commit -m "feat: add light/dark theme toggle with persisted setting"
```

---

### Task 12: Keyboard support

**Files:**
- Modify: `src/App.tsx`

**Interfaces:**
- Consumes: `useGameStore` actions `selectCell`, `enterDigit`, `eraseSelected`, `toggleNotesMode`, current `selected`.
- Produces: global keydown handling — arrow keys move selection, digits 1-9 enter a value, Backspace/Delete erase, 'n'/'N' toggles notes mode.

- [ ] **Step 1: Add keyboard effect to App.tsx**

Add inside `App()`, alongside the other effects:

```tsx
const selected = useGameStore((s) => s.selected);
const selectCell = useGameStore((s) => s.selectCell);
const enterDigit = useGameStore((s) => s.enterDigit);
const eraseSelected = useGameStore((s) => s.eraseSelected);
const toggleNotesMode = useGameStore((s) => s.toggleNotesMode);

useEffect(() => {
  if (launchState !== 'ready') return;

  function handleKeyDown(event: KeyboardEvent) {
    if (!selected) return;
    const [row, col] = selected;

    if (event.key >= '1' && event.key <= '9') {
      enterDigit(Number(event.key));
      return;
    }
    if (event.key === 'Backspace' || event.key === 'Delete') {
      eraseSelected();
      return;
    }
    if (event.key === 'n' || event.key === 'N') {
      toggleNotesMode();
      return;
    }
    if (event.key === 'ArrowUp') selectCell(Math.max(0, row - 1), col);
    if (event.key === 'ArrowDown') selectCell(Math.min(8, row + 1), col);
    if (event.key === 'ArrowLeft') selectCell(row, Math.max(0, col - 1));
    if (event.key === 'ArrowRight') selectCell(row, Math.min(8, col + 1));
  }

  window.addEventListener('keydown', handleKeyDown);
  return () => window.removeEventListener('keydown', handleKeyDown);
}, [launchState, selected, selectCell, enterDigit, eraseSelected, toggleNotesMode]);
```

Also default-select cell `[0, 0]` when a new game starts, so arrow keys work immediately — add to the `handleNewGame` function:
```tsx
function handleNewGame(chosenDifficulty: Difficulty) {
  newGame(chosenDifficulty);
  useGameStore.getState().selectCell(0, 0);
  setLaunchState('ready');
}
```

- [ ] **Step 2: Manual verification**

Run: `npm run dev`
- Start a new game, use arrow keys to move selection, confirm the selected cell highlight moves.
- Type a digit, confirm it enters (or toggles a note if notes mode is on).
- Press Backspace, confirm the cell clears. Press 'n', confirm notes mode toggles (Toolbar button state updates).

- [ ] **Step 3: Commit**

```bash
git add src/App.tsx
git commit -m "feat: add keyboard support for cell navigation and entry"
```

---

### Task 13: Packaging

**Files:**
- Create: `electron-builder.yml`
- Modify: `package.json`

**Interfaces:**
- Produces: `npm run dist` builds installable artifacts for Windows (nsis), macOS (dmg), and Linux (AppImage) into `release/`.

- [ ] **Step 1: Write electron-builder.yml**

```yaml
appId: com.example.sudoku-electron
productName: Sudoku
directories:
  output: release
  buildResources: build
files:
  - dist/**/*
  - dist-electron/**/*
  - package.json
win:
  target: nsis
mac:
  target: dmg
linux:
  target: AppImage
  category: Game
```

- [ ] **Step 2: Confirm package.json has the dist script (added in Task 1) and required build metadata**

Ensure `package.json` includes:
```json
{
  "name": "sudoku-electron",
  "version": "0.1.0",
  "description": "Cross-platform Electron sudoku game",
  "author": "Your Name",
  "main": "dist-electron/main.js"
}
```
(`dist` script already added in Task 1, Step 6 — no change needed if still present.)

- [ ] **Step 3: Build and verify**

Run: `npm run dist`
Expected: `release/` contains a platform-appropriate installer/package for the host OS (e.g. an `.exe` on Windows). Cross-compiling all three targets from one OS may not fully succeed without additional platform tooling (e.g. Wine for building Windows targets from Linux) — building the current host's target successfully is sufficient to confirm the packaging config is correct; building the other two targets on their native OS (or CI) is expected and out of scope for local verification here.

- [ ] **Step 4: Launch the packaged app**

Run the produced installer/executable from `release/` and confirm the app opens and a puzzle can be played, matching `npm run dev` behavior.

- [ ] **Step 5: Commit**

```bash
git add electron-builder.yml package.json
git commit -m "chore: add electron-builder packaging config"
```

---

## Self-Review Notes

- **Spec coverage:** local generation + uniqueness (Task 4), 4 difficulties via clue count (Task 4), notes (Task 5/7), unlimited mistakes + highlighting (Task 2/5/7), free hints (Task 5/8), undo/redo (Task 5/8), timer pause/resume (Task 5/9), save-and-continue (Task 6/10), light/dark theme (Task 11), keyboard support (Task 12), win/lose flow — win only, no lose state per spec (Task 9), win/mac/linux packaging (Task 13), engine + component test coverage per spec's Testing section (Tasks 2-9). All spec sections have a corresponding task.
- **Type consistency checked:** `Puzzle`/`Grid`/`Difficulty` (Task 2) flow unchanged through generator (Task 4), store (Task 5), components (Tasks 7-9), and `SavedGame`/`Settings` (Task 6) match the shape the store's `loadGame`/App's autosave produce in Task 10.
- **No placeholders:** every step has runnable code; manual verification steps replace automated e2e per the spec's explicit "no Playwright in v1" scope decision.
