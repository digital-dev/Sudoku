# Sudoku Electron App — Design Spec

Date: 2026-08-01

## Purpose

Cross-platform (Windows/macOS/Linux) Electron desktop clone of sudoku.com core solo-play experience: locally generated puzzles, notes, undo/redo, hints, save-and-continue, light/dark theme.

## Scope (v1)

In scope:
- Locally generated puzzles (no server/API dependency), guaranteed unique solution
- 4 difficulty levels (Easy/Medium/Hard/Expert), approximated via clue count
- Pencil-mark notes mode
- Unlimited mistakes — conflicting cells highlighted red, no game-over state
- Free/unlimited hints — reveals correct value for selected cell
- Undo/redo
- Timer (pause/resume)
- Save-and-continue: in-progress game persists across app restarts
- Light/dark theme toggle
- Keyboard support (arrow keys, digits, backspace, notes toggle)
- Packaging for Windows, macOS, Linux via electron-builder

Out of scope (explicitly deferred):
- Accounts/cloud sync
- Daily challenges
- Multiplayer / leaderboards
- Alternate game modes (killer/irregular sudoku)
- Achievements/long-term stats history
- True human-technique-based difficulty rating (using clue-count approximation instead)
- Sound effects
- E2E test automation (Playwright) — unit/component tests only for v1
- macOS code signing/notarization (unsigned local builds only)

## Architecture

Renderer owns all game logic (pure TS, no Electron/React dependency in the engine itself — importable/testable in isolation, and portable to a future web build if ever wanted). Main process is thin: window lifecycle, native menu, and IPC handlers for persistence only. No IPC used for gameplay moves — everything happens in-renderer, since this is a single-player local app and per-move IPC round trips would be pure overhead.

```
sudoku-electron/
  electron/                # main process (TS)
    main.ts                # window creation, native menu, app lifecycle
    preload.ts              # contextBridge: exposes save/load/settings API to renderer
    store.ts                # electron-store wrapper (settings + current game slices)
  src/                      # renderer (React + TypeScript, Vite)
    engine/                 # pure TS, no React/Electron deps — unit testable standalone
      generator.ts          # randomized backtracking full-grid fill + dig-holes w/ uniqueness check
      solver.ts              # backtracking solver; used for uniqueness validation and hints
      validate.ts            # row/column/3x3-box duplicate/conflict detection
      types.ts               # shared engine types (Grid, Cell, Difficulty, etc.)
    state/                   # Zustand store: game state, actions, undo/redo history
    components/              # Board, Cell, NumberPad, Toolbar, Timer, DifficultyModal, SettingsModal, WinOverlay
    App.tsx
  electron-builder.yml
  package.json
```

## Puzzle Engine

- **Generate:** randomized backtracking fills an empty 9x9 grid to produce a complete valid solution.
- **Dig holes:** cells removed one at a time in random order; after each removal, the solver counts solutions up to a cap of 2 — if more than 1 solution exists, the cell is restored. This guarantees every generated puzzle has exactly one solution.
- **Difficulty → target clue count** (tunable constants):
  - Easy: ~40–45 clues
  - Medium: ~32–35 clues
  - Hard: ~26–29 clues
  - Expert: ~22–25 clues
  - Known simplification: difficulty is approximated by clue count, not by required solving technique (e.g. naked pairs, X-wing). Documented here as a deliberate v1 simplification, not an oversight.
- **Validate:** on every cell entry, check row/column/box for duplicate values; conflicting cells are flagged for red highlight. No cap on mistakes — highlighting is purely visual feedback.
- **Win detection:** grid is full and zero conflicts exist → win state, timer stops, win overlay shown.
- **Hint:** the solution grid is cached at generation time; hint action fills the selected cell with its correct value from the cached solution. Unlimited/free — no counter needed for v1.

## State & Persistence

- **In-memory state (Zustand store, renderer):** grid (given/user-entered/notes per cell), selected cell, current difficulty, timer (elapsed seconds, running/paused), set of currently-conflicting cells, undo/redo history stack, notes-mode toggle, theme.
- **Persisted state (main process, electron-store, JSON in Electron's per-OS userData dir):**
  - `settings`: theme (light/dark)
  - `currentGame`: full grid state (given + user cells + notes) + cached solution + elapsed time + difficulty
  - Renderer talks to persistence only through the preload-exposed `contextBridge` API (`saveGame`, `loadGame`, `saveSettings`, `loadSettings`) — no direct filesystem/node access from renderer, per Electron security best practice (`contextIsolation: true`, `nodeIntegration: false`).
  - Save triggered on every move (debounced ~500ms) and on app quit (`before-quit`); loaded once on launch.

## UI Flow

1. App launch → check for saved `currentGame`.
   - If present: resume directly into Board screen with saved state.
   - If absent: show difficulty picker first.
2. Board screen: 9x9 grid, number pad (1–9 + erase), toolbar (Undo, Redo, Notes toggle, Erase, Hint, New Game, Pause/Resume), timer display, theme toggle.
3. Win: grid completes with no conflicts → win overlay (elapsed time, difficulty, "New Game" button); saved game cleared.
4. Keyboard support: arrow keys move cell selection, digit keys 1–9 enter a value (respecting notes-mode), Backspace/Delete erase, 'N' toggles notes mode.

## Testing

- **Vitest** for `engine/`: generator produces puzzles with a unique solution at every difficulty tier; solver correctness against known solved grids; `validate.ts` conflict detection across rows/columns/boxes.
- **Vitest + React Testing Library** for key components: Board renders 81 cells correctly from state; Cell click sets selection; NumberPad entry updates the store; win-detection triggers the win overlay.
- No end-to-end (Playwright) automation in v1 — deferred as out of scope; manual verification of the packaged app substitutes for now.

## Packaging

- `electron-builder` targets: `win` (nsis), `mac` (dmg), `linux` (AppImage).
- `npm run dist` builds all three targets. Building the macOS target requires running on macOS (or CI with macOS runners); local unsigned builds are acceptable for personal/dev use — code signing/notarization is out of scope for v1.
- Placeholder app icon for v1; swappable later.

## Dev Tooling

- Vite for renderer HMR; `electron-vite` (or `concurrently` + `electron`) for main-process reload in dev.
- ESLint + Prettier, TypeScript strict mode throughout (engine, state, components, main process).
