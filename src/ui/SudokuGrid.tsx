import React, { useEffect, useRef, useCallback } from 'react';
import { BoardMatrix } from '../game/types';
import { getPeers } from '../timely/grid';
import { CellCoord, Digit } from '../timely/types';
import { useTheme } from '../theme/themeContext';
import { SudokuCell } from './SudokuCell';

interface SudokuGridProps {
  board: BoardMatrix;
  selectedCell: CellCoord | null;
  /** Set of cell indices (row*9+col) in the extended multi-selection. */
  selectedCells?: Set<number>;
  completedUnitCells?: Set<string>;
  onSelectCell: (row: number, col: number, modifiers?: { shift?: boolean; ctrl?: boolean }) => void;
  /** Called while pointer is dragged across a cell (empty cell, no modifier). */
  onCellDragAdd?: (row: number, col: number) => void;
  onDigitInput: (digit: Digit, forceNotes?: boolean) => void;
  onErase: () => void;
  onUndo?: () => void;
  onToggleNotesMode: () => void;
  onRequestHint?: () => void;
  /** Receives the raw key string plus modifier flags for the parent to dispatch. */
  onKeyboardInput?: (key: string, modifiers: { shift: boolean; ctrl: boolean; meta: boolean }) => void;
}

export const SudokuGrid: React.FC<SudokuGridProps> = React.memo(({
  board,
  selectedCell,
  selectedCells = new Set(),
  completedUnitCells,
  onSelectCell,
  onCellDragAdd,
  onDigitInput,
  onErase,
  onUndo,
  onToggleNotesMode,
  onRequestHint,
  onKeyboardInput,
}) => {
  const { tokens } = useTheme();
  const isDraggingRef = useRef(false);

  const peerKeys = React.useMemo(() => {
    if (!selectedCell) return new Set<string>();
    const peers = getPeers(selectedCell.row, selectedCell.col);
    return new Set(peers.map((p) => `${p.row},${p.col}`));
  }, [selectedCell]);

  const selectedValue = selectedCell ? board[selectedCell.row][selectedCell.col].value : 0;

  // ── Keep latest callbacks in a ref so the keyboard handler never stales ──

  const latestRef = useRef({
    onSelectCell,
    onDigitInput,
    onErase,
    onUndo,
    onToggleNotesMode,
    onRequestHint,
    onKeyboardInput,
    selectedCell,
  });
  latestRef.current = {
    onSelectCell,
    onDigitInput,
    onErase,
    onUndo,
    onToggleNotesMode,
    onRequestHint,
    onKeyboardInput,
    selectedCell,
  };

  // ── Global keyboard listener ───────────────────────────────────────────

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA'
      ) {
        return;
      }

      const { onKeyboardInput: kbInput, selectedCell: cell, onSelectCell: selectCell } =
        latestRef.current;

      // If the parent provides a unified keyboard handler, delegate everything
      if (kbInput) {
        // For bare Arrow keys with no cell selected, seed selection at (0,0)
        if (!cell && e.key.startsWith('Arrow')) {
          selectCell(0, 0);
          e.preventDefault();
          return;
        }
        kbInput(e.key, { shift: e.shiftKey, ctrl: e.ctrlKey, meta: e.metaKey });
        // Prevent browser scrolling on arrows / space
        if (
          e.key.startsWith('Arrow') ||
          e.key === ' ' ||
          e.key === 'Backspace' ||
          e.key === 'Delete'
        ) {
          e.preventDefault();
        }
        return;
      }

      // ── Fallback legacy handler (no onKeyboardInput provided) ──────────

      const { onUndo: undo, onToggleNotesMode: toggleNotes, onRequestHint: requestHint } =
        latestRef.current;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        if (undo) { undo(); e.preventDefault(); }
        return;
      }

      if (!cell) {
        if (e.key.startsWith('Arrow')) { selectCell(0, 0); e.preventDefault(); }
        return;
      }

      const { row, col } = cell;
      switch (e.key) {
        case 'ArrowUp':    selectCell((row + 8) % 9, col); e.preventDefault(); break;
        case 'ArrowDown':  selectCell((row + 1) % 9, col); e.preventDefault(); break;
        case 'ArrowLeft':  selectCell(row, (col + 8) % 9); e.preventDefault(); break;
        case 'ArrowRight': selectCell(row, (col + 1) % 9); e.preventDefault(); break;
        case 'Backspace': case 'Delete': case '0':
          latestRef.current.onErase(); e.preventDefault(); break;
        case ' ': toggleNotes(); e.preventDefault(); break;
        case 'n': case 'N': toggleNotes(); e.preventDefault(); break;
        case 'u': case 'U': if (undo) { undo(); e.preventDefault(); } break;
        case 'h': case 'H': if (requestHint) { requestHint(); e.preventDefault(); } break;
        default:
          if (/^[1-9]$/.test(e.key)) {
            latestRef.current.onDigitInput(
              parseInt(e.key, 10) as Digit,
              e.shiftKey || undefined,
            );
            e.preventDefault();
          }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // ── Drag selection (pointer events on grid container) ─────────────────

  const handlePointerDown = useCallback(() => {
    isDraggingRef.current = false;
  }, []);

  const handleCellPointerEnter = useCallback(
    (r: number, c: number) => {
      if (typeof PointerEvent !== 'undefined') {
        // Only fire if primary pointer is held – we detect via isDragging
        // which is set by onPointerMove on the grid
        if (isDraggingRef.current && onCellDragAdd) {
          onCellDragAdd(r, c);
        }
      }
    },
    [onCellDragAdd],
  );

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (e.buttons === 1) {
      isDraggingRef.current = true;
    }
  }, []);

  const handlePointerUp = useCallback(() => {
    isDraggingRef.current = false;
  }, []);

  const handleGridFocus = () => {
    if (!selectedCell) {
      onSelectCell(0, 0);
    }
  };

  return (
    <div
      role="grid"
      tabIndex={0}
      aria-label="Sudoku Board"
      onFocus={handleGridFocus}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(9, 1fr)',
        width: '100%',
        aspectRatio: '1 / 1',
        border: `2px solid ${tokens.borderStrong}`,
        backgroundColor: tokens.bgElevated,
        borderRadius: '4px',
        overflow: 'hidden',
        touchAction: 'none', // needed for pointer events on mobile
      }}
    >
      {board.map((rowArr, r) =>
        rowArr.map((cell, c) => {
          const isSelected = selectedCell?.row === r && selectedCell?.col === c;
          const cellIdx = r * 9 + c;
          const isInMultiSelect = selectedCells.size > 0 && selectedCells.has(cellIdx);
          const isPeer = peerKeys.has(`${r},${c}`);
          const isSameDigit = selectedValue !== 0 && cell.value === selectedValue;
          const isUnitCompleted = completedUnitCells?.has(`${r},${c}`) ?? false;

          return (
            <SudokuCell
              key={`${r}-${c}`}
              cell={cell}
              isSelected={isSelected}
              isInMultiSelect={isInMultiSelect}
              isPeerOfSelected={isPeer}
              isSameDigitAsSelected={isSameDigit}
              isUnitCompleted={isUnitCompleted}
              onClick={onSelectCell}
              onPointerEnter={handleCellPointerEnter}
            />
          );
        })
      )}
    </div>
  );
});
