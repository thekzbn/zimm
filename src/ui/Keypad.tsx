import React from 'react';
import { InputMode } from '../game/types';
import { useI18n } from '../i18n/i18nContext';
import { Digit } from '../timely/types';

interface KeypadProps {
  inputMode: InputMode;
  onToggleInputMode: () => void;
  onDigitClick: (digit: Digit) => void;
  onEraseClick: () => void;
  onUndoClick?: () => void;
  canUndo?: boolean;
  onHintClick?: () => void;
  hintsRemaining?: number;
  maxHints?: number;
  onPrimaryAction?: () => void;
  primaryActionLabel?: string;
  /** Remaining count per digit 1–9 (null = not computed yet). */
  remainingDigits?: Record<Digit, number> | null;
  /** Currently active paint brush digit (null = cell-first mode). */
  paintDigit?: Digit | null;
}

export const Keypad: React.FC<KeypadProps> = ({
  inputMode,
  onToggleInputMode,
  onDigitClick,
  onEraseClick,
  onUndoClick,
  canUndo = false,
  onHintClick,
  hintsRemaining = 3,
  maxHints = 3,
  onPrimaryAction,
  primaryActionLabel,
  remainingDigits = null,
  paintDigit = null,
}) => {
  const { t } = useI18n();
  const isNotes = inputMode === 'notes';

  const toolbarClass = onHintClick ? 'zimm-toolbar' : 'zimm-toolbar zimm-toolbar--no-hint';

  return (
    <div className="zimm-keypad">
      {/* Action toolbar: Undo, Erase, Notes, Hint */}
      <div className={toolbarClass} role="group" aria-label={t.game.inputModeLabel}>
        <button
          type="button"
          className="zimm-tool-btn"
          onClick={onUndoClick}
          disabled={!onUndoClick || !canUndo}
          aria-label={`${t.game.undo} (Ctrl+Z)`}
          title={`${t.game.undo} — Ctrl+Z or U`}
        >
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 7v6h6" />
            <path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13" />
          </svg>
          <span>{t.game.undo}</span>
        </button>

        <button
          type="button"
          className="zimm-tool-btn"
          onClick={onEraseClick}
          aria-label={`${t.game.erase} (Delete)`}
          title={`${t.game.erase} — Delete or Backspace`}
        >
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M20 20H7L3 16c-.6-.6-.6-1.5 0-2.1L13.1 3.8c.6-.6 1.5-.6 2.1 0l5 5c.6.6.6 1.5 0 2.1L11 20" />
          </svg>
          <span>{t.game.erase}</span>
        </button>

        <button
          type="button"
          className="zimm-tool-btn"
          onClick={onToggleInputMode}
          aria-pressed={isNotes}
          aria-label={`${t.game.notesMode} (Space)`}
          title={`${t.game.notesMode} — Space or N · Shift+1-9 for direct note entry`}
        >
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 20h9" />
            <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
          </svg>
          <span>{t.game.notesMode}</span>
        </button>

        {onHintClick && (
          <button
            type="button"
            className="zimm-tool-btn"
            onClick={onHintClick}
            disabled={hintsRemaining <= 0}
            aria-label={`${t.game.hint} (${hintsRemaining}/${maxHints})`}
            title={`${t.game.hint} — up to ${maxHints} per game`}
          >
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M9 18h6" />
              <path d="M10 22h4" />
              <path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.3h6c0-1 .4-1.8 1-2.3A7 7 0 0 0 12 2z" />
            </svg>
            <span>
              {t.game.hint} ({hintsRemaining})
            </span>
          </button>
        )}
      </div>

      {/* 3×3 Digit Keypad with remaining-count badges */}
      <div className="zimm-digits" role="group" aria-label="Number keypad">
        {([1, 2, 3, 4, 5, 6, 7, 8, 9] as Digit[]).map((digit) => {
          const remaining = remainingDigits ? remainingDigits[digit] : null;
          const isComplete = remaining !== null && remaining === 0;
          const isPaintActive = paintDigit === digit;

          return (
            <button
              key={digit}
              type="button"
              className={[
                'zimm-digit-btn',
                isNotes ? 'zimm-digit-btn--notes' : '',
                isComplete ? 'zimm-digit-btn--complete' : '',
                isPaintActive ? 'zimm-digit-btn--paint' : '',
              ].filter(Boolean).join(' ')}
              onClick={() => onDigitClick(digit)}
              aria-label={
                isNotes
                  ? `${t.game.pencilNotes} ${digit}`
                  : isPaintActive
                    ? `${digit} (paint mode active — tap again or Escape to cancel)`
                    : `${digit}${remaining !== null ? `, ${remaining} remaining` : ''}`
              }
              aria-pressed={isPaintActive}
              disabled={isComplete && !isNotes}
              title={
                isPaintActive
                  ? `Digit ${digit} paint brush active. Tap cells to place. Press again or Escape to cancel.`
                  : isComplete
                    ? `${digit} — all placed`
                    : `${digit}${remaining !== null ? ` — ${remaining} left` : ''}`
              }
            >
              {/* Main digit label */}
              <span className="zimm-digit-btn__num">{digit}</span>

              {/* Remaining count badge */}
              {remaining !== null && (
                <span
                  className={`zimm-digit-btn__count ${isComplete ? 'zimm-digit-btn__count--done' : ''}`}
                  aria-hidden="true"
                >
                  {isComplete ? '✓' : remaining}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Primary CTA directly below digit pad */}
      {onPrimaryAction && primaryActionLabel && (
        <button
          type="button"
          className="zimm-btn-primary"
          onClick={onPrimaryAction}
        >
          {primaryActionLabel}
        </button>
      )}

      <p className="zimm-help">
        {isNotes
          ? t.game.notesHelp
          : paintDigit !== null
            ? t.game.paintHelp
            : onHintClick
              ? t.game.hintHelp
              : t.game.shortcutsHelp}
      </p>
    </div>
  );
};
