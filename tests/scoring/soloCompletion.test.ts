import { describe, expect, it } from 'vitest';
import { initializeBoard } from '../../src/game/boardState';
import { cellCoord, createInputState, getEffectiveCells, selectSingleCell } from '../../src/game/inputState';
import { SoloRecordStore, StorageLike } from '../../src/scoring/recordStore';
import { applySoloValuePlacement } from '../../src/scoring/soloCompletion';
import { PRECOMPUTED_FALLBACKS } from '../../src/timely/precomputedFallbacks';
import { Digit, Grid } from '../../src/timely/types';

function createMemoryStorage(): StorageLike {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
  };
}

describe('Solo Keypad/Digit Placement Completion Path', () => {
  it('scores and persists a record when the final cell is completed via single-cell keypad selection', () => {
    const fallback = PRECOMPUTED_FALLBACKS.beginner;
    const solutionGrid = fallback.solutionGrid;

    // Build a grid with only (8, 8) left empty so one final keypad placement completes it
    const almostSolvedGrid: Grid = solutionGrid.map((row, r) =>
      row.map((val, c) => (r === 8 && c === 8 ? 0 : val))
    );
    const board = initializeBoard(almostSolvedGrid);
    const store = new SoloRecordStore(createMemoryStorage());

    // Simulate selecting cell (8, 8) and pressing the final digit on the keypad
    const inputState = selectSingleCell(createInputState(), 8, 8);
    const effectiveCells = getEffectiveCells(inputState);
    expect(effectiveCells).toHaveLength(1);

    const { row, col } = cellCoord(effectiveCells[0]);
    const finalDigit = solutionGrid[row][col] as Digit;

    const result = applySoloValuePlacement({
      board,
      solutionGrid,
      row,
      col,
      digit: finalDigit,
      tier: 'beginner',
      solveDurationSeconds: 180,
      mistakesCount: 0,
      hintsUsedCount: 0,
      recordStore: store,
    });

    expect(result.isCorrect).toBe(true);
    expect(result.completed).toBe(true);
    expect(result.score).not.toBeNull();
    expect(result.score!.score).toBe(1500);
    expect(result.outcome).not.toBeNull();
    expect(result.outcome!.recorded).toBe(true);
    expect(result.outcome!.previousBestScore).toBeNull();
    expect(store.getTierRecord('beginner').bestScore).toBe(1500);
    expect(store.getTierRecord('beginner').totalSolves).toBe(1);
  });

  it('does not score or record when a placement leaves cells incomplete or is a mistake', () => {
    const fallback = PRECOMPUTED_FALLBACKS.intermediate;
    const solutionGrid = fallback.solutionGrid;

    // Leave two cells empty
    const twoLeftGrid: Grid = solutionGrid.map((row, r) =>
      row.map((val, c) => ((r === 8 && c === 7) || (r === 8 && c === 8) ? 0 : val))
    );
    const board = initializeBoard(twoLeftGrid);
    const store = new SoloRecordStore(createMemoryStorage());

    const partial = applySoloValuePlacement({
      board,
      solutionGrid,
      row: 8,
      col: 7,
      digit: solutionGrid[8][7] as Digit,
      tier: 'intermediate',
      solveDurationSeconds: 200,
      mistakesCount: 0,
      hintsUsedCount: 0,
      recordStore: store,
    });

    expect(partial.isCorrect).toBe(true);
    expect(partial.completed).toBe(false);
    expect(partial.score).toBeNull();
    expect(partial.outcome).toBeNull();
    expect(store.getTierRecord('intermediate').totalSolves).toBe(0);
  });
});
