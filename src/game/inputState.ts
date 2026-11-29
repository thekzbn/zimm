/**
 * Input ergonomics state types and pure reducer helpers.
 *
 * Owns: activeCell (primary focus), selectedCells (multi-selection set),
 * paintDigit (digit-first brush), and helpers for batch board mutations.
 *
 * These are pure functions – they receive and return plain values so they
 * are easy to test without React.
 */

import { GRID_SIZE } from '../timely/grid';
import { Digit } from '../timely/types';
import { BoardMatrix } from './types';

// ─── State ─────────────────────────────────────────────────────────────────

export interface InputErgonomicsState {
  /** Index of the focused cell (row * 9 + col), or null when nothing is selected. */
  activeCell: number | null;
  /** Set of cell indices forming the extended multi-selection. */
  selectedCells: Set<number>;
  /**
   * Digit currently locked as an active paint brush (digit-first mode).
   * null means cell-first mode (default).
   */
  paintDigit: Digit | null;
}

export function createInputState(): InputErgonomicsState {
  return {
    activeCell: null,
    selectedCells: new Set(),
    paintDigit: null,
  };
}

// ─── Cell index helpers ─────────────────────────────────────────────────────

export function cellIndex(row: number, col: number): number {
  return row * GRID_SIZE + col;
}

export function cellCoord(index: number): { row: number; col: number } {
  return { row: Math.floor(index / GRID_SIZE), col: index % GRID_SIZE };
}

// ─── Transitions ───────────────────────────────────────────────────────────

/**
 * Single tap / click – sets primary focus, clears multi-selection and paint.
 */
export function selectSingleCell(
  _state: InputErgonomicsState,
  row: number,
  col: number,
): InputErgonomicsState {
  return {
    activeCell: cellIndex(row, col),
    selectedCells: new Set(),
    paintDigit: null,
  };
}

/**
 * Ctrl/Cmd+Click – toggle the clicked cell in/out of multi-selection without
 * changing primary focus or clearing existing selection.
 */
export function toggleCellInSelection(
  state: InputErgonomicsState,
  row: number,
  col: number,
): InputErgonomicsState {
  const idx = cellIndex(row, col);
  const next = new Set(state.selectedCells);
  if (next.has(idx)) {
    next.delete(idx);
  } else {
    next.add(idx);
  }
  // Ensure active cell is in the set so it participates in batch ops
  if (state.activeCell !== null) next.add(state.activeCell);
  return { ...state, selectedCells: next };
}

/**
 * Shift+Click – extend selection from activeCell to the clicked cell via a
 * rectangular bounding-box fill (consistent with spreadsheet convention).
 */
export function extendSelectionTo(
  state: InputErgonomicsState,
  row: number,
  col: number,
): InputErgonomicsState {
  const anchor = state.activeCell;
  if (anchor === null) {
    return selectSingleCell(state, row, col);
  }
  const { row: ar, col: ac } = cellCoord(anchor);
  const rMin = Math.min(ar, row);
  const rMax = Math.max(ar, row);
  const cMin = Math.min(ac, col);
  const cMax = Math.max(ac, col);
  const next = new Set<number>();
  for (let r = rMin; r <= rMax; r++) {
    for (let c = cMin; c <= cMax; c++) {
      next.add(cellIndex(r, c));
    }
  }
  return { ...state, selectedCells: next };
}

/**
 * Add a cell to the selection (used for drag gestures).
 */
export function addCellToSelection(
  state: InputErgonomicsState,
  row: number,
  col: number,
): InputErgonomicsState {
  const idx = cellIndex(row, col);
  if (state.selectedCells.has(idx)) return state;
  const next = new Set(state.selectedCells);
  if (state.activeCell !== null) next.add(state.activeCell);
  next.add(idx);
  return { ...state, selectedCells: next };
}

/**
 * Escape or tap outside – clear multi-selection back to active-cell-only focus.
 * Also exits paint mode.
 */
export function clearSelection(state: InputErgonomicsState): InputErgonomicsState {
  return { ...state, selectedCells: new Set(), paintDigit: null };
}

// ─── Keyboard navigation ───────────────────────────────────────────────────

type Direction = 'up' | 'down' | 'left' | 'right';

export function navigateCell(
  state: InputErgonomicsState,
  direction: Direction,
): InputErgonomicsState {
  const idx = state.activeCell ?? 0;
  const { row, col } = cellCoord(idx);
  let nr = row;
  let nc = col;
  switch (direction) {
    case 'up':
      nr = (row + 8) % 9;
      break;
    case 'down':
      nr = (row + 1) % 9;
      break;
    case 'left':
      nc = (col + 8) % 9;
      break;
    case 'right':
      nc = (col + 1) % 9;
      break;
  }
  return { activeCell: cellIndex(nr, nc), selectedCells: new Set(), paintDigit: null };
}

// ─── Paint mode ────────────────────────────────────────────────────────────

/**
 * Lock a digit as the active paint brush. Calling with the same digit as
 * the current brush cancels paint mode.
 */
export function activatePaintDigit(
  state: InputErgonomicsState,
  digit: Digit,
): InputErgonomicsState {
  if (state.paintDigit === digit) {
    return { ...state, paintDigit: null };
  }
  return { ...state, paintDigit: digit };
}

// ─── Remaining digit counting ──────────────────────────────────────────────

/**
 * Returns a map of digit → number of remaining placements needed.
 * A correctly placed digit occupies one of the 9 available slots globally.
 */
export function computeRemainingDigits(board: BoardMatrix): Record<Digit, number> {
  const counts: Record<number, number> = {};
  for (let d = 1; d <= 9; d++) counts[d] = 0;

  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const v = board[r][c].value;
      if (v !== 0 && !board[r][c].isError) {
        counts[v] = (counts[v] ?? 0) + 1;
      }
    }
  }

  const remaining: Record<number, number> = {};
  for (let d = 1; d <= 9; d++) {
    remaining[d] = Math.max(0, 9 - counts[d]);
  }
  return remaining as Record<Digit, number>;
}

// ─── Batch board mutations ─────────────────────────────────────────────────

/**
 * Returns all effective cell indices for a batch operation:
 * the union of activeCell and selectedCells (if selection is non-empty),
 * or just activeCell.
 */
export function getEffectiveCells(state: InputErgonomicsState): number[] {
  if (state.selectedCells.size > 0) {
    const all = new Set(state.selectedCells);
    if (state.activeCell !== null) all.add(state.activeCell);
    return Array.from(all);
  }
  if (state.activeCell !== null) return [state.activeCell];
  return [];
}

/**
 * Atomically toggle a note candidate across all effective cells.
 * Skips given cells and cells with committed values.
 * Returns a new board with all note changes applied.
 */
export function batchToggleNote(
  board: BoardMatrix,
  cells: number[],
  digit: Digit,
): BoardMatrix {
  // Determine whether we should add or remove based on majority state
  let addCount = 0;
  let removeCount = 0;
  for (const idx of cells) {
    const { row, col } = cellCoord(idx);
    const cell = board[row][col];
    if (cell.isGiven || cell.value !== 0) continue;
    if (cell.notes.has(digit)) {
      removeCount++;
    } else {
      addCount++;
    }
  }
  // If any cell would gain the note, add to all; otherwise remove from all
  const shouldAdd = addCount > 0;

  return board.map((rowArr, r) =>
    rowArr.map((cell, c) => {
      const idx = cellIndex(r, c);
      if (!cells.includes(idx)) return cell;
      if (cell.isGiven || cell.value !== 0) return cell;
      const next = new Set(cell.notes);
      if (shouldAdd) {
        next.add(digit);
      } else {
        next.delete(digit);
      }
      return { ...cell, notes: next };
    }),
  );
}

/**
 * Atomically erase all effective cells (clear value + notes).
 * Skips given cells.
 */
export function batchEraseCells(board: BoardMatrix, cells: number[]): BoardMatrix {
  const cellSet = new Set(cells);
  return board.map((rowArr, r) =>
    rowArr.map((cell, c) => {
      if (!cellSet.has(cellIndex(r, c))) return cell;
      if (cell.isGiven) return cell;
      if (cell.value === 0 && cell.notes.size === 0) return cell;
      return { ...cell, value: 0, isError: false, notes: new Set(), isHintTarget: false };
    }),
  );
}
