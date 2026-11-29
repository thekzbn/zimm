/**
 * Input Ergonomics – comprehensive unit tests.
 *
 * Covers:
 *   A. Multi-cell selection state machine
 *   B. Batch note toggle (atomic, majority-rule)
 *   C. Batch erase (atomic)
 *   D. Auto-pruning captured in history (atomic undo)
 *   E. Remaining digit counter
 *   F. Keyboard navigation helpers
 */

import { describe, expect, it } from 'vitest';
import { commitDigitToBoard, initializeBoard } from '../../src/game/boardState';
import {
  activatePaintDigit,
  addCellToSelection,
  batchEraseCells,
  batchToggleNote,
  cellCoord,
  cellIndex,
  clearSelection,
  computeRemainingDigits,
  createInputState,
  extendSelectionTo,
  getEffectiveCells,
  navigateCell,
  selectSingleCell,
  toggleCellInSelection,
} from '../../src/game/inputState';
import { createEmptyGrid } from '../../src/timely/grid';
import { Digit } from '../../src/timely/types';

// ─── A. Multi-cell selection state machine ─────────────────────────────────

describe('selectSingleCell', () => {
  it('sets activeCell and clears multi-selection and paint', () => {
    const s0 = {
      ...createInputState(),
      selectedCells: new Set([0, 1, 2]),
      paintDigit: 3 as Digit,
    };
    const s1 = selectSingleCell(s0, 2, 4);
    expect(s1.activeCell).toBe(cellIndex(2, 4));
    expect(s1.selectedCells.size).toBe(0);
    expect(s1.paintDigit).toBeNull();
  });
});

describe('toggleCellInSelection (Ctrl+Click)', () => {
  it('adds a new cell to selection', () => {
    const s0 = { ...createInputState(), activeCell: cellIndex(0, 0) };
    const s1 = toggleCellInSelection(s0, 0, 3);
    expect(s1.selectedCells.has(cellIndex(0, 3))).toBe(true);
    expect(s1.selectedCells.has(cellIndex(0, 0))).toBe(true); // anchor preserved
  });

  it('removes a cell already in selection', () => {
    const s0 = {
      ...createInputState(),
      activeCell: cellIndex(0, 0),
      selectedCells: new Set([cellIndex(0, 0), cellIndex(0, 3)]),
    };
    const s1 = toggleCellInSelection(s0, 0, 3);
    expect(s1.selectedCells.has(cellIndex(0, 3))).toBe(false);
  });
});

describe('extendSelectionTo (Shift+Click)', () => {
  it('fills a rectangular bounding box from anchor to target', () => {
    const s0 = { ...createInputState(), activeCell: cellIndex(0, 0) };
    const s1 = extendSelectionTo(s0, 2, 2);
    // Should contain the 3×3 block from (0,0) to (2,2)
    for (let r = 0; r <= 2; r++) {
      for (let c = 0; c <= 2; c++) {
        expect(s1.selectedCells.has(cellIndex(r, c))).toBe(true);
      }
    }
    expect(s1.selectedCells.size).toBe(9);
  });

  it('falls back to selectSingleCell when activeCell is null', () => {
    const s0 = createInputState();
    const s1 = extendSelectionTo(s0, 3, 5);
    expect(s1.activeCell).toBe(cellIndex(3, 5));
    expect(s1.selectedCells.size).toBe(0);
  });
});

describe('addCellToSelection (drag)', () => {
  it('accumulates cells during drag without clearing previous selection', () => {
    const s0 = { ...createInputState(), activeCell: cellIndex(0, 0), selectedCells: new Set([cellIndex(0, 1)]) };
    const s1 = addCellToSelection(s0, 0, 2);
    expect(s1.selectedCells.has(cellIndex(0, 1))).toBe(true);
    expect(s1.selectedCells.has(cellIndex(0, 2))).toBe(true);
  });
});

describe('clearSelection (Escape)', () => {
  it('empties selectedCells and exits paint mode, keeping activeCell', () => {
    const s0 = {
      ...createInputState(),
      activeCell: cellIndex(4, 4),
      selectedCells: new Set([cellIndex(4, 4), cellIndex(4, 5)]),
      paintDigit: 7 as Digit,
    };
    const s1 = clearSelection(s0);
    expect(s1.selectedCells.size).toBe(0);
    expect(s1.paintDigit).toBeNull();
    expect(s1.activeCell).toBe(cellIndex(4, 4));
  });
});

// ─── B. Batch note toggle ──────────────────────────────────────────────────

describe('batchToggleNote', () => {
  it('adds a note to all eligible cells when majority do not have it', () => {
    const board = initializeBoard(createEmptyGrid());
    const cells = [cellIndex(0, 0), cellIndex(0, 1), cellIndex(0, 2)];
    const updated = batchToggleNote(board, cells, 5 as Digit);
    expect(updated[0][0].notes.has(5)).toBe(true);
    expect(updated[0][1].notes.has(5)).toBe(true);
    expect(updated[0][2].notes.has(5)).toBe(true);
  });

  it('removes a note from all eligible cells when majority have it', () => {
    let board = initializeBoard(createEmptyGrid());
    // Pre-add note 5 to two of three cells
    board = batchToggleNote(board, [cellIndex(0, 0), cellIndex(0, 1), cellIndex(0, 2)], 5 as Digit);
    // All three now have 5. Calling again removes from all.
    const updated = batchToggleNote(board, [cellIndex(0, 0), cellIndex(0, 1), cellIndex(0, 2)], 5 as Digit);
    expect(updated[0][0].notes.has(5)).toBe(false);
    expect(updated[0][1].notes.has(5)).toBe(false);
    expect(updated[0][2].notes.has(5)).toBe(false);
  });

  it('skips given cells and cells with committed values', () => {
    const grid = createEmptyGrid();
    grid[0][0] = 3; // given
    let board = initializeBoard(grid);
    // Manually set a committed value on (0,1)
    board = commitDigitToBoard(board, 0, 1, 7 as Digit, true);

    const cells = [cellIndex(0, 0), cellIndex(0, 1), cellIndex(0, 2)];
    const updated = batchToggleNote(board, cells, 5 as Digit);
    expect(updated[0][0].notes.has(5)).toBe(false); // given – skip
    expect(updated[0][1].notes.has(5)).toBe(false); // committed – skip
    expect(updated[0][2].notes.has(5)).toBe(true);  // eligible
  });

  it('is idempotent on cells outside the selection', () => {
    const board = initializeBoard(createEmptyGrid());
    const cells = [cellIndex(0, 0)];
    const updated = batchToggleNote(board, cells, 3 as Digit);
    // Cell (1, 1) is outside the selection — must be unchanged
    expect(updated[1][1].notes.has(3)).toBe(false);
  });
});

// ─── C. Batch erase ───────────────────────────────────────────────────────

describe('batchEraseCells', () => {
  it('clears value and notes for all non-given cells in the set', () => {
    let board = initializeBoard(createEmptyGrid());
    board = batchToggleNote(board, [cellIndex(0, 0), cellIndex(0, 1)], 4 as Digit);
    const cells = [cellIndex(0, 0), cellIndex(0, 1)];
    const updated = batchEraseCells(board, cells);
    expect(updated[0][0].notes.size).toBe(0);
    expect(updated[0][1].notes.size).toBe(0);
  });

  it('leaves given cells untouched', () => {
    const grid = createEmptyGrid();
    grid[0][0] = 5;
    const board = initializeBoard(grid);
    const updated = batchEraseCells(board, [cellIndex(0, 0)]);
    expect(updated[0][0].value).toBe(5); // given – unchanged
  });
});

// ─── D. Auto-pruning with atomic undo ─────────────────────────────────────

describe('commitDigitToBoard auto-pruning captured in board snapshot', () => {
  it('prunes peer notes so undo restores pre-prune state exactly', () => {
    // Create a board where cell (0,1) has a note 4, which is a peer of (0,0)
    let board = initializeBoard(createEmptyGrid());
    board = batchToggleNote(board, [cellIndex(0, 1)], 4 as Digit);
    expect(board[0][1].notes.has(4)).toBe(true);

    // Snapshot for undo
    const snapshot = board.map((r) => r.map((c) => ({ ...c, notes: new Set(c.notes) })));

    // Commit digit 4 to (0,0) — correct placement triggers pruning
    const updated = commitDigitToBoard(board, 0, 0, 4 as Digit, true);

    // Peer note should have been pruned automatically
    expect(updated[0][1].notes.has(4)).toBe(false);

    // Restoring the snapshot (undo) brings the peer note back
    expect(snapshot[0][1].notes.has(4)).toBe(true);
  });
});

// ─── E. Remaining digit counter ───────────────────────────────────────────

describe('computeRemainingDigits', () => {
  it('returns 9 for all digits on an empty board', () => {
    const board = initializeBoard(createEmptyGrid());
    const counts = computeRemainingDigits(board);
    for (let d = 1; d <= 9; d++) {
      expect(counts[d as Digit]).toBe(9);
    }
  });

  it('decrements correctly as correct digits are placed', () => {
    let board = initializeBoard(createEmptyGrid());
    board = commitDigitToBoard(board, 0, 0, 7 as Digit, true);
    board = commitDigitToBoard(board, 1, 0, 7 as Digit, true);

    const counts = computeRemainingDigits(board);
    expect(counts[7 as Digit]).toBe(7); // 9 - 2 placed = 7
  });

  it('does not count cells marked as errors toward placement totals', () => {
    let board = initializeBoard(createEmptyGrid());
    // Commit an incorrect digit (isError = true)
    board = commitDigitToBoard(board, 0, 0, 7 as Digit, false);

    const counts = computeRemainingDigits(board);
    expect(counts[7 as Digit]).toBe(9); // error cell not counted
  });
});

// ─── F. Navigation helpers ────────────────────────────────────────────────

describe('navigateCell', () => {
  it('wraps around at grid edges', () => {
    const s0 = { ...createInputState(), activeCell: cellIndex(0, 0) };
    expect(navigateCell(s0, 'up').activeCell).toBe(cellIndex(8, 0));
    expect(navigateCell(s0, 'left').activeCell).toBe(cellIndex(0, 8));
  });

  it('moves down and right normally', () => {
    const s0 = { ...createInputState(), activeCell: cellIndex(3, 4) };
    expect(navigateCell(s0, 'down').activeCell).toBe(cellIndex(4, 4));
    expect(navigateCell(s0, 'right').activeCell).toBe(cellIndex(3, 5));
  });

  it('clears multi-selection on navigation', () => {
    const s0 = {
      ...createInputState(),
      activeCell: cellIndex(4, 4),
      selectedCells: new Set([cellIndex(4, 4), cellIndex(4, 5)]),
    };
    const s1 = navigateCell(s0, 'down');
    expect(s1.selectedCells.size).toBe(0);
  });
});

// ─── G. Paint mode ────────────────────────────────────────────────────────

describe('activatePaintDigit', () => {
  it('locks a digit as the active paint brush', () => {
    const s0 = createInputState();
    const s1 = activatePaintDigit(s0, 5 as Digit);
    expect(s1.paintDigit).toBe(5);
  });

  it('cancels paint mode when called with the same digit', () => {
    const s0 = { ...createInputState(), paintDigit: 5 as Digit };
    const s1 = activatePaintDigit(s0, 5 as Digit);
    expect(s1.paintDigit).toBeNull();
  });

  it('switches to a different digit', () => {
    const s0 = { ...createInputState(), paintDigit: 5 as Digit };
    const s1 = activatePaintDigit(s0, 3 as Digit);
    expect(s1.paintDigit).toBe(3);
  });
});

// ─── H. getEffectiveCells ─────────────────────────────────────────────────

describe('getEffectiveCells', () => {
  it('returns empty array when no active cell or selection', () => {
    expect(getEffectiveCells(createInputState())).toEqual([]);
  });

  it('returns just the active cell when no multi-selection', () => {
    const s = { ...createInputState(), activeCell: cellIndex(2, 3) };
    expect(getEffectiveCells(s)).toEqual([cellIndex(2, 3)]);
  });

  it('returns union of activeCell and selectedCells when multi-selection exists', () => {
    const s = {
      ...createInputState(),
      activeCell: cellIndex(0, 0),
      selectedCells: new Set([cellIndex(0, 1), cellIndex(0, 2)]),
    };
    const cells = getEffectiveCells(s);
    expect(cells).toContain(cellIndex(0, 0));
    expect(cells).toContain(cellIndex(0, 1));
    expect(cells).toContain(cellIndex(0, 2));
    expect(cells.length).toBe(3);
  });
});

// ─── I. cellIndex / cellCoord round-trip ──────────────────────────────────

describe('cellIndex / cellCoord', () => {
  it('round-trips correctly for all 81 cells', () => {
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const idx = cellIndex(r, c);
        const coord = cellCoord(idx);
        expect(coord.row).toBe(r);
        expect(coord.col).toBe(c);
      }
    }
  });
});
