import React from 'react';
import { useI18n } from '../i18n/i18nContext';
import { RecordSolveOutcome } from '../scoring/recordStore';
import { SoloScoreResult } from '../scoring/soloScore';
import { useModalFocusTrap } from './useModalFocusTrap';

interface SoloResultModalProps {
  scoreResult: SoloScoreResult;
  recordOutcome: RecordSolveOutcome;
  onPlayAgain: () => void;
  onClose: () => void;
}

function formatDuration(totalSeconds: number): string {
  const rounded = Math.max(0, Math.round(totalSeconds));
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export const SoloResultModal: React.FC<SoloResultModalProps> = ({
  scoreResult,
  recordOutcome,
  onPlayAgain,
  onClose,
}) => {
  const { t } = useI18n();
  const dialogRef = useModalFocusTrap(true, onClose);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="solo-result-modal-title"
      className="zimm-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div ref={dialogRef} className="zimm-modal zimm-modal--md" tabIndex={-1}>
        <div className="zimm-modal__header">
          <div>
            <h2 id="solo-result-modal-title" className="zimm-modal__title">
              {t.game.completed}
            </h2>
            <p className="zimm-mode-header__desc" style={{ marginTop: 'var(--space-1)' }}>
              {t.modes.soloTitle} · {t.difficulties[scoreResult.tier]}
            </p>
          </div>
          <button
            type="button"
            className="zimm-modal__close"
            onClick={onClose}
            aria-label={t.common.close}
          >
            {t.common.close}
          </button>
        </div>

        <div className="zimm-solo-score-hero">
          <span className="zimm-solo-score-hero__label">{t.soloScore.scoreLabel}</span>
          <span className="zimm-solo-score-hero__value">
            {scoreResult.score.toLocaleString()}
          </span>
          {recordOutcome.isNewBestScore && recordOutcome.previousBestScore !== null && (
            <span className="zimm-solo-best-note">
              {t.soloScore.newPersonalBest} ({t.soloScore.previousBest}:{' '}
              {recordOutcome.previousBestScore.toLocaleString()})
            </span>
          )}
        </div>

        <div className="zimm-solo-breakdown">
          <div className="zimm-solo-breakdown__row">
            <span className="zimm-solo-breakdown__key">{t.soloScore.basePoints}</span>
            <span className="zimm-solo-breakdown__val">
              {t.difficulties[scoreResult.tier]} · {scoreResult.basePoints.toLocaleString()}
            </span>
          </div>

          <div className="zimm-solo-breakdown__row">
            <span className="zimm-solo-breakdown__key">{t.soloScore.timeVsTarget}</span>
            <span className="zimm-solo-breakdown__val">
              {formatDuration(scoreResult.rawSpeedSeconds)}
              {scoreResult.effectiveSolveTimeSeconds > scoreResult.rawSpeedSeconds
                ? ` (${t.soloScore.effectiveTimeShort} ${formatDuration(
                    scoreResult.effectiveSolveTimeSeconds
                  )})`
                : ''}{' '}
              / {formatDuration(scoreResult.expectedBenchmarkSeconds)} (×
              {scoreResult.speedFactor.toFixed(2)})
            </span>
          </div>

          <div className="zimm-solo-breakdown__row">
            <span className="zimm-solo-breakdown__key">{t.soloScore.cleanBonus}</span>
            <span className="zimm-solo-breakdown__val">
              {scoreResult.isClean ? t.soloScore.cleanApplied : t.soloScore.cleanNotApplied}
            </span>
          </div>

          {!scoreResult.isClean && (
            <div className="zimm-solo-breakdown__row">
              <span className="zimm-solo-breakdown__key">{t.soloScore.penaltiesSummary}</span>
              <span className="zimm-solo-breakdown__val">
                {scoreResult.mistakesCount} / {scoreResult.hintsUsedCount}
              </span>
            </div>
          )}
        </div>

        <div className="zimm-modal__footer">
          <button
            type="button"
            className="zimm-btn-primary"
            style={{ width: 'auto' }}
            onClick={onPlayAgain}
          >
            {t.result.playAgain}
          </button>
        </div>
      </div>
    </div>
  );
};
