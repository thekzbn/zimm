# Changelog

All notable changes to **Zimm** are documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

### Added
- **Solo Scoring & Personal Records (`feat/solo-scoring`):**
  - Pure Solo Play scoring module (`src/scoring/soloScore.ts`, `src/scoring/config.ts`) computing a `0–10,000` score from difficulty base points (`1,000` / `2,000` / `3,500` / `5,000`), clamped speed factor (`[0.25, 4/3]`) via `calculatePerformance`, and a `1.5×` clean-solve bonus when mistakes and hints are both zero, without modifying any competitive rating state.
  - Versioned localStorage personal records store (`src/scoring/recordStore.ts`) tracking per-tier best score, fastest raw solve time, clean solves, total solves, current clean streak, and a 50-entry bounded history with safe fallback on corrupt or incompatible schemas.
  - Dedicated `SoloResultModal` (`src/ui/SoloResultModal.tsx`) displaying the focal score, breakdown, and quiet personal-best reveal, plus current-tier best in the Solo stats row and a compact per-tier records list in `SoloGameView`.
  - English and Yorùbá translations, glossary entries (`Score`, `Personal Best`, `Clean Bonus`, `Clean Streak`), and a plain-language Solo scoring section in `HowToPlayModal`.
- **Input Ergonomics & Speed Controls (`feat/input-ergonomics`):**
  - Multi-cell selection (`selectedCells: Set<number>`) alongside primary focus (`activeCell: number | null`) supporting Shift+Click rectangular extension, Ctrl/Cmd+Click toggling, pointer drag selection, and `Escape` to clear.
  - Atomic batch note toggling (`batchToggleNote`) and batch erase (`batchEraseCells`) recorded as single undoable history snapshots.
  - Digit-First ("Paint") mode (`paintDigit: Digit | null`) activated by selecting a keypad digit without an active cell, cancelled via re-tapping the digit or pressing `Escape`.
  - Keypad remaining digit counters (`computeRemainingDigits`) with `tabular-nums` `--text-xs` badges and completion dimming when all 9 valid instances are placed.
  - Expanded keyboard acceleration: `Space` (toggle notes), `Shift+1-9` (direct candidate note entry), `WASD`/`HJKL`/Arrows (grid navigation), `U`/`Ctrl+Z`/`Cmd+Z` (undo), `Backspace`/`Delete` (erase), and `Escape` (clear selection / exit paint mode).

### Changed
- **Ground-Up UI & UX Redesign (`refactor/ui-redesign`):** Rebuilt the interface with a `chess.com`-inspired persistent left navigation rail on desktop, a dedicated landing page (`LandingView`) prioritising Live Match, a strictly flat 1px-bordered layout, a constrained 4-step prose type scale, inline difficulty tabs and stats above the board, and a `sudoku.com`-style 3x3 digit keypad with Undo/Erase/Notes/Hint actions.
- **Accessibility & Resilience:** Darkened light-mode `textMuted` (`#5e423e`) and `statusError` (`#821917`) to pass WCAG AA 4.5:1 contrast, added modal focus trapping (`useModalFocusTrap`), `ErrorBoundary` recovery around game views, `tabIndex={0}` grid entry, `role="alert"` on inline errors, and `prefers-reduced-motion` support.

---

## [0.1.0] - 2026-11-22

### Added
- **Core Game Modes:** Complete implementation of Solo unrated play, Live Head-to-Head, and Asynchronous Head-to-Head challenge modes.
- **tiMely Puzzle Engine:** MRV recursive backtracking generation, uniqueness proof with capped solution counter (cap = 2), tiered logical solver, difficulty profiles, and 3-stage hint pipeline.
- **Endgame Rating Engine:** Difficulty-adjusted performance normalization, conventional Elo updates, asymmetric hidden reserve pool tax, and independent difficulty spike compensation.
- **Fair Play Telemetry:** Rule-based heuristic anomaly detection, minimal telemetry recording, multi-match corroboration, human maintainer review queue, and 30-day retention purge.
- **Pencil Notes:** Fully isolated candidate scratchpad with add, toggle, clear, and peer auto-pruning.
- **Localization:** 100% key parity between English (`en`) and Yorùbá (`yo`) with authentic diacritics and tone marks.
- **Theme & Design System:** `numb` brand palette (Brown Derby, Falu Red, Tamarillo, Zeus) with light/dark modes, Inter typography, and WCAG AA contrast compliance.
- **Automated Test Suite:** 13 test suites with 39 passing tests covering puzzle generation, uniqueness proofs, Elo math, hint costs, fair play, and localization parity.
- **Comprehensive Documentation:** Full technical references, maintainer reserve pool documentation, and open-source contribution guidelines.
