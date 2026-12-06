import React, { useState, useEffect, useCallback, useRef } from 'react';
import { eventRecorder } from '../fairplay/eventRecorder';
import {
  commitDigitToBoard,
  eraseCellFromBoard,
  initializeBoard,
  isBoardCompleted,
} from '../game/boardState';
import {
  InputErgonomicsState,
  activatePaintDigit,
  addCellToSelection,
  batchEraseCells,
  batchToggleNote,
  cellCoord,
  clearSelection,
  computeRemainingDigits,
  createInputState,
  extendSelectionTo,
  getEffectiveCells,
  navigateCell,
  selectSingleCell,
  toggleCellInSelection,
} from '../game/inputState';
import { BoardMatrix, InputMode } from '../game/types';
import { useI18n } from '../i18n/i18nContext';
import {
  RecordSolveOutcome,
  SoloRecordsState,
  soloRecordStore,
} from '../scoring/recordStore';
import { calculateSoloScore, SoloScoreResult } from '../scoring/soloScore';
import { createStagedHint } from '../timely/hintStager';
import { solveLogically } from '../timely/logicalSolver';
import { generatePuzzle } from '../timely/pipeline';
import { CellCoord, DifficultyTier, Digit, GeneratedPuzzle, StagedHint } from '../timely/types';
import { HintModal } from './HintModal';
import { Keypad } from './Keypad';
import { MatchTimer } from './MatchTimer';
import { SoloResultModal } from './SoloResultModal';
import { SudokuGrid } from './SudokuGrid';
import { getCompletedUnitCells } from './unitCompletion';

const ALL_TIERS: DifficultyTier[] = ['beginner', 'intermediate', 'advanced', 'expert'];

function formatRecordTime(seconds: number | null): string {
  if (seconds === null) return '—';
  const rounded = Math.max(0, Math.round(seconds));
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

function cloneBoard(matrix: BoardMatrix): BoardMatrix {
  return matrix.map((row) =>
    row.map((cell) => ({ ...cell, notes: new Set(cell.notes) }))
  );
}

export const SoloGameView: React.FC = () => {
  const { t } = useI18n();

  const [tier, setTier] = useState<DifficultyTier>('intermediate');
  const [puzzle, setPuzzle] = useState<GeneratedPuzzle | null>(null);
  const [board, setBoard] = useState<BoardMatrix>([]);
  const [history, setHistory] = useState<BoardMatrix[]>([]);
  const [completedUnitCells, setCompletedUnitCells] = useState<Set<string>>(new Set());

  // ── Input ergonomics state ─────────────────────────────────────────────
  const [inputErgo, setInputErgo] = useState<InputErgonomicsState>(createInputState);

  // Derived: legacy single-cell coordinate for components that still expect it
  const selectedCell: CellCoord | null =
    inputErgo.activeCell !== null ? cellCoord(inputErgo.activeCell) : null;

  const [inputMode, setInputMode] = useState<InputMode>('value');
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [isActive, setIsActive] = useState<boolean>(false);
  const [mistakes, setMistakes] = useState<number>(0);
  const [hintsUsed, setHintsUsed] = useState<number>(0);
  const [currentHint, setCurrentHint] = useState<StagedHint | null>(null);
  const [hintStage, setHintStage] = useState<1 | 2 | 3>(1);
  const [showResult, setShowResult] = useState<boolean>(false);
  const [soloResult, setSoloResult] = useState<{
    score: SoloScoreResult;
    outcome: RecordSolveOutcome;
  } | null>(null);
  const [records, setRecords] = useState<SoloRecordsState>(() => soloRecordStore.getState());
  const [storageError, setStorageError] = useState<boolean>(() => soloRecordStore.hasStorageError());

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const matchIdRef = useRef<string>(`solo_${Date.now()}`);

  // Remaining digit counts derived from board
  const remainingDigits = board.length > 0 ? computeRemainingDigits(board) : null;

  const startNewGame = useCallback((selectedTier: DifficultyTier) => {
    const newPuzzle = generatePuzzle(selectedTier);
    setPuzzle(newPuzzle);
    setBoard(initializeBoard(newPuzzle.initialGrid));
    setHistory([]);
    setInputErgo(createInputState());
    setInputMode('value');
    setElapsedSeconds(0);
    setMistakes(0);
    setHintsUsed(0);
    setCurrentHint(null);
    setShowResult(false);
    setSoloResult(null);
    setIsActive(true);

    matchIdRef.current = `solo_${Date.now()}`;
    eventRecorder.recordEvent(matchIdRef.current, 'solo_player', 'puzzle_assigned');
  }, []);

  useEffect(() => {
    startNewGame(tier);
  }, [tier, startNewGame]);

  useEffect(() => {
    return soloRecordStore.subscribe(() => {
      setRecords(soloRecordStore.getState());
      setStorageError(soloRecordStore.hasStorageError());
    });
  }, []);

  useEffect(() => {
    if (isActive) {
      timerRef.current = setInterval(() => {
        setElapsedSeconds((s) => s + 1);
      }, 1000);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isActive]);

  // ── Cell selection handlers ────────────────────────────────────────────

  const applyDigitToCell = useCallback(
    (row: number, col: number, digit: Digit, isNotes: boolean) => {
      if (!puzzle || !isActive) return;
      const cell = board[row][col];
      if (cell.isGiven) return;

      if (isNotes) {
        setHistory((prev) => [...prev, cloneBoard(board)]);
        setBoard((prev) => batchToggleNote(prev, [row * 9 + col], digit));
        eventRecorder.recordEvent(matchIdRef.current, 'solo_player', 'note_toggled', {
          cell: { row, col },
          digit,
        });
        return;
      }

      const isCorrect = puzzle.solutionGrid[row][col] === digit;
      setHistory((prev) => [...prev, cloneBoard(board)]);
      const updatedBoard = commitDigitToBoard(board, row, col, digit, isCorrect);
      setBoard(updatedBoard);

      if (isCorrect) {
        eventRecorder.recordEvent(matchIdRef.current, 'solo_player', 'digit_placed', {
          cell: { row, col },
          digit,
        });

        const completed = getCompletedUnitCells(updatedBoard, row, col);
        if (completed.size > 0) {
          setCompletedUnitCells(completed);
          setTimeout(() => setCompletedUnitCells(new Set()), 650);
        }

        if (isBoardCompleted(updatedBoard, puzzle.solutionGrid)) {
          setIsActive(false);
          const score = calculateSoloScore({
            tier,
            solveDurationSeconds: elapsedSeconds,
            mistakesCount: mistakes,
            hintsUsedCount: hintsUsed,
            completed: true,
          });
          if (score) {
            const outcome = soloRecordStore.recordSolve(score, true);
            setSoloResult({ score, outcome });
          }
          setShowResult(true);
          eventRecorder.recordEvent(matchIdRef.current, 'solo_player', 'puzzle_completed');
        }
      } else {
        setMistakes((m) => m + 1);
        eventRecorder.recordEvent(matchIdRef.current, 'solo_player', 'mistake_incurred', {
          cell: { row, col },
          digit,
        });
      }
    },
    [puzzle, isActive, board, tier, elapsedSeconds, mistakes, hintsUsed],
  );

  const handleCellSelect = useCallback(
    (r: number, c: number, modifiers?: { shift?: boolean; ctrl?: boolean }) => {
      if (modifiers?.shift) {
        setInputErgo((s) => extendSelectionTo(s, r, c));
      } else if (modifiers?.ctrl) {
        setInputErgo((s) => toggleCellInSelection(s, r, c));
      } else if (inputErgo.paintDigit !== null) {
        const paint = inputErgo.paintDigit;
        setInputErgo((s) => ({
          activeCell: r * 9 + c,
          selectedCells: new Set(),
          paintDigit: s.paintDigit,
        }));
        applyDigitToCell(r, c, paint, inputMode === 'notes');
      } else {
        setInputErgo((s) => selectSingleCell(s, r, c));
      }
    },
    [inputErgo.paintDigit, inputMode, applyDigitToCell],
  );

  const handleCellDragAdd = useCallback((r: number, c: number) => {
    setInputErgo((s) => addCellToSelection(s, r, c));
  }, []);

  // ── Undo ──────────────────────────────────────────────────────────────

  const handleUndo = useCallback(() => {
    if (!isActive || history.length === 0) return;
    const previous = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setBoard(previous);
  }, [isActive, history]);

  // ── Digit input (single cell or batch) ────────────────────────────────

  const handleDigitInput = useCallback(
    (digit: Digit, forceNotes?: boolean) => {
      if (!puzzle || !isActive) return;

      const effectiveCells = getEffectiveCells(inputErgo);
      if (effectiveCells.length === 0) {
        // No cell selected – activate paint mode for the digit
        setInputErgo((s) => activatePaintDigit(s, digit));
        return;
      }

      const isNotes = forceNotes || inputMode === 'notes';

      // Batch note toggle (multi-selection or notes mode on single cell)
      if (isNotes) {
        setHistory((prev) => [...prev, cloneBoard(board)]);
        setBoard((prev) => batchToggleNote(prev, effectiveCells, digit));
        eventRecorder.recordEvent(matchIdRef.current, 'solo_player', 'note_toggled', {
          digit,
        });
        return;
      }

      // Value placement is only valid for a single active cell
      if (effectiveCells.length === 1) {
        const { row, col } = cellCoord(effectiveCells[0]);
        const cell = board[row][col];
        if (cell.isGiven) return;

        const isCorrect = puzzle.solutionGrid[row][col] === digit;
        setHistory((prev) => [...prev, cloneBoard(board)]);
        const updatedBoard = commitDigitToBoard(board, row, col, digit, isCorrect);
        setBoard(updatedBoard);

        if (isCorrect) {
          eventRecorder.recordEvent(matchIdRef.current, 'solo_player', 'digit_placed', {
            cell: { row, col },
            digit,
          });

          const completed = getCompletedUnitCells(updatedBoard, row, col);
          if (completed.size > 0) {
            setCompletedUnitCells(completed);
            setTimeout(() => setCompletedUnitCells(new Set()), 650);
          }

          if (isBoardCompleted(updatedBoard, puzzle.solutionGrid)) {
            setIsActive(false);
            setShowResult(true);
            eventRecorder.recordEvent(matchIdRef.current, 'solo_player', 'puzzle_completed');
          }
        } else {
          setMistakes((m) => m + 1);
          eventRecorder.recordEvent(matchIdRef.current, 'solo_player', 'mistake_incurred', {
            cell: { row, col },
            digit,
          });
        }
      }
    },
    [inputErgo, puzzle, isActive, board, inputMode],
  );

  // ── Erase (single or batch) ────────────────────────────────────────────

  const handleErase = useCallback(() => {
    if (!isActive) return;

    const effectiveCells = getEffectiveCells(inputErgo);
    if (effectiveCells.length === 0) return;

    if (effectiveCells.length > 1) {
      const hasAnything = effectiveCells.some((idx) => {
        const { row, col } = cellCoord(idx);
        const cell = board[row][col];
        return !cell.isGiven && (cell.value !== 0 || cell.notes.size > 0);
      });
      if (!hasAnything) return;

      setHistory((prev) => [...prev, cloneBoard(board)]);
      setBoard((prev) => batchEraseCells(prev, effectiveCells));
      eventRecorder.recordEvent(matchIdRef.current, 'solo_player', 'digit_erased');
      return;
    }

    // Single cell
    const { row, col } = cellCoord(effectiveCells[0]);
    const cell = board[row][col];
    if (cell.isGiven || (cell.value === 0 && cell.notes.size === 0)) return;

    setHistory((prev) => [...prev, cloneBoard(board)]);
    setBoard((prev) => eraseCellFromBoard(prev, row, col));
    eventRecorder.recordEvent(matchIdRef.current, 'solo_player', 'digit_erased', {
      cell: { row, col },
    });
  }, [inputErgo, isActive, board]);

  // ── Keypad digit click (may activate paint brush) ─────────────────────

  const handleDigitButtonClick = useCallback(
    (digit: Digit) => {
      if (inputErgo.paintDigit !== null) {
        // Tapping active paint digit cancels; tapping another switches brush
        setInputErgo((s) => activatePaintDigit(s, digit));
        return;
      }
      const effectiveCells = getEffectiveCells(inputErgo);
      if (effectiveCells.length === 0) {
        // Toggle paint brush
        setInputErgo((s) => activatePaintDigit(s, digit));
        return;
      }
      handleDigitInput(digit);
    },
    [inputErgo, handleDigitInput],
  );

  // ── Keyboard handler (passed down to SudokuGrid) ───────────────────────

  const handleKeyboardInput = useCallback(
    (key: string, modifiers: { shift: boolean; ctrl: boolean; meta: boolean }) => {
      if (!isActive) return;

      if ((modifiers.ctrl || modifiers.meta) && key.toLowerCase() === 'z') {
        handleUndo();
        return;
      }

      if (key === 'Escape') {
        setInputErgo((s) => clearSelection(s));
        return;
      }

      if (key === ' ' || key === 'n' || key === 'N') {
        setInputMode((m) => (m === 'value' ? 'notes' : 'value'));
        return;
      }

      if (key === 'u' || key === 'U') {
        handleUndo();
        return;
      }

      const navMap: Record<string, Parameters<typeof navigateCell>[1]> = {
        ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
        w: 'up', W: 'up', s: 'down', S: 'down',
        a: 'left', A: 'left', d: 'right', D: 'right',
        h: 'left', H: 'left', j: 'down', J: 'down',
        k: 'up', K: 'up', l: 'right', L: 'right',
      };
      if (navMap[key]) {
        setInputErgo((s) =>
          s.activeCell === null ? { ...s, activeCell: 0 } : navigateCell(s, navMap[key]),
        );
        return;
      }

      if (key === 'Backspace' || key === 'Delete' || key === '0') {
        handleErase();
        return;
      }

      if (/^[1-9]$/.test(key)) {
        const digit = parseInt(key, 10) as Digit;
        handleDigitInput(digit, modifiers.shift || undefined);
        return;
      }
    },
    [isActive, handleUndo, handleErase, handleDigitInput],
  );

  // ── Hint request ──────────────────────────────────────────────────────

  const handleRequestHint = useCallback(() => {
    if (!puzzle || !isActive || hintsUsed >= 3) return;

    const currentGrid = board.map((r) => r.map((c) => c.value));
    const validation = solveLogically(currentGrid, tier);
    const nextDeduction = validation.deductionLog[0];

    if (nextDeduction) {
      setHintsUsed((h) => h + 1);
      setHintStage(1);
      const staged = createStagedHint(nextDeduction, 1);
      setCurrentHint(staged);
      const { row, col } = nextDeduction.targetCell;
      setInputErgo((s) => selectSingleCell(s, row, col));

      eventRecorder.recordEvent(matchIdRef.current, 'solo_player', 'hint_requested', {
        cell: nextDeduction.targetCell,
        hintStage: 1,
      });
    }
  }, [puzzle, isActive, hintsUsed, board, tier]);

  const handleAdvanceHintStage = () => {
    if (!currentHint || hintStage >= 3) return;
    setHintStage((s) => (s + 1) as 2 | 3);
  };

  const currentTierRecord = records.tiers[tier];
  const hasAnyRecord = ALL_TIERS.some((d) => records.tiers[d].totalSolves > 0);

  return (
    <div className="zimm-workspace">
      {/* Left Column: Inline Difficulty Tabs + Stats + 9x9 Grid */}
      <div className="zimm-board-col">
        <div className="zimm-board-meta">
          <div className="zimm-difficulty" role="group" aria-label={t.common.difficulty}>
            {ALL_TIERS.map((d) => (
              <button
                key={d}
                type="button"
                className="zimm-difficulty__btn"
                onClick={() => setTier(d)}
                aria-pressed={tier === d}
              >
                {t.difficulties[d]}
              </button>
            ))}
          </div>

          <div className="zimm-stats">
            <div className="zimm-stat">
              <span className="zimm-stat__label">{t.game.mistakes}</span>
              <span className={`zimm-stat__value ${mistakes > 0 ? 'zimm-stat__value--error' : ''}`}>
                {mistakes}
              </span>
            </div>
            <MatchTimer seconds={elapsedSeconds} />
            <div className="zimm-stat">
              <span className="zimm-stat__label">{t.soloScore.bestLabel}</span>
              <span className="zimm-stat__value">
                {currentTierRecord.bestScore !== null
                  ? currentTierRecord.bestScore.toLocaleString()
                  : '—'}
              </span>
            </div>
          </div>
        </div>

        <div className="zimm-grid-wrap">
          {board.length > 0 && (
            <SudokuGrid
              board={board}
              selectedCell={selectedCell}
              selectedCells={inputErgo.selectedCells}
              completedUnitCells={completedUnitCells}
              onSelectCell={handleCellSelect}
              onCellDragAdd={handleCellDragAdd}
              onDigitInput={handleDigitInput}
              onErase={handleErase}
              onUndo={handleUndo}
              onToggleNotesMode={() => setInputMode((m) => (m === 'value' ? 'notes' : 'value'))}
              onRequestHint={handleRequestHint}
              onKeyboardInput={handleKeyboardInput}
            />
          )}
        </div>
      </div>

      {/* Right Column: Mode Context + 3x3 Keypad + Primary Action */}
      <div className="zimm-controls-col">
        <div className="zimm-mode-header">
          <h2 className="zimm-mode-header__title">{t.modes.soloTitle}</h2>
          <p className="zimm-mode-header__desc">{t.modes.soloSubtitle}</p>
        </div>

        <Keypad
          inputMode={inputMode}
          onToggleInputMode={() => setInputMode((m) => (m === 'value' ? 'notes' : 'value'))}
          onDigitClick={handleDigitButtonClick}
          onEraseClick={handleErase}
          onUndoClick={handleUndo}
          canUndo={history.length > 0 && isActive}
          onHintClick={handleRequestHint}
          hintsRemaining={3 - hintsUsed}
          maxHints={3}
          onPrimaryAction={() => startNewGame(tier)}
          primaryActionLabel={t.game.newPuzzle}
          remainingDigits={remainingDigits}
          paintDigit={inputErgo.paintDigit}
        />

        <section className="zimm-solo-records" aria-label={t.soloScore.recordsTitle}>
          <h3 className="zimm-solo-records__title">{t.soloScore.recordsTitle}</h3>
          {storageError && (
            <p className="zimm-solo-records__empty" role="status">
              {t.soloScore.recordsStorageError}
            </p>
          )}
          {!hasAnyRecord ? (
            <p className="zimm-solo-records__empty">{t.soloScore.recordsEmpty}</p>
          ) : (
            <div className="zimm-solo-records__list">
              {ALL_TIERS.map((d) => {
                const rec = records.tiers[d];
                return (
                  <div
                    key={d}
                    className={`zimm-solo-records__row ${
                      d === tier ? 'zimm-solo-records__row--active' : ''
                    }`}
                  >
                    <span className="zimm-solo-records__tier">{t.difficulties[d]}</span>
                    <span className="zimm-solo-records__metric">
                      {rec.bestScore !== null ? rec.bestScore.toLocaleString() : '—'}
                    </span>
                    <span className="zimm-solo-records__meta">
                      {formatRecordTime(rec.fastestTimeSeconds)}
                      {rec.currentCleanStreak > 0
                        ? ` · ${rec.currentCleanStreak}`
                        : ''}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <HintModal
        hint={currentHint}
        currentStage={hintStage}
        onAdvanceStage={handleAdvanceHintStage}
        onClose={() => setCurrentHint(null)}
        hintsRemaining={3 - hintsUsed}
      />

      {showResult && soloResult && (
        <SoloResultModal
          scoreResult={soloResult.score}
          recordOutcome={soloResult.outcome}
          onPlayAgain={() => startNewGame(tier)}
          onClose={() => setShowResult(false)}
        />
      )}
    </div>
  );
};
