import { commitDigitToBoard, isBoardCompleted } from '../game/boardState';
import { BoardMatrix } from '../game/types';
import { DifficultyTier, Digit, Grid } from '../timely/types';
import { RecordSolveOutcome, SoloRecordStore } from './recordStore';
import { calculateSoloScore, SoloScoreResult } from './soloScore';

export interface SoloPlacementCompletion {
  updatedBoard: BoardMatrix;
  isCorrect: boolean;
  completed: boolean;
  score: SoloScoreResult | null;
  outcome: RecordSolveOutcome | null;
}

/**
 * Applies a value digit placement to a solo board and, if the placement
 * completes the puzzle, calculates the solo score and records it.
 */
export function applySoloValuePlacement(params: {
  board: BoardMatrix;
  solutionGrid: Grid;
  row: number;
  col: number;
  digit: Digit;
  tier: DifficultyTier;
  solveDurationSeconds: number;
  mistakesCount: number;
  hintsUsedCount: number;
  recordStore: SoloRecordStore;
}): SoloPlacementCompletion {
  const {
    board,
    solutionGrid,
    row,
    col,
    digit,
    tier,
    solveDurationSeconds,
    mistakesCount,
    hintsUsedCount,
    recordStore,
  } = params;

  const isCorrect = solutionGrid[row][col] === digit;
  const updatedBoard = commitDigitToBoard(board, row, col, digit, isCorrect);

  if (!isCorrect || !isBoardCompleted(updatedBoard, solutionGrid)) {
    return {
      updatedBoard,
      isCorrect,
      completed: false,
      score: null,
      outcome: null,
    };
  }

  const score = calculateSoloScore({
    tier,
    solveDurationSeconds,
    mistakesCount,
    hintsUsedCount,
    completed: true,
  });

  const outcome = score ? recordStore.recordSolve(score, true) : null;

  return {
    updatedBoard,
    isCorrect: true,
    completed: true,
    score,
    outcome,
  };
}
