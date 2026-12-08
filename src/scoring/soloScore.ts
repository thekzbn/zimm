import { calculatePerformance } from '../endgame/performance';
import { DIFFICULTY_PROFILES } from '../timely/profiles';
import { DifficultyTier } from '../timely/types';
import { DEFAULT_SOLO_SCORING_CONFIG, SoloScoringConfig } from './config';

export interface SoloScoreInput {
  tier: DifficultyTier;
  solveDurationSeconds: number;
  mistakesCount: number;
  hintsUsedCount: number;
  completed?: boolean;
}

export interface SoloScoreResult {
  score: number;
  tier: DifficultyTier;
  basePoints: number;
  rawSpeedSeconds: number;
  expectedBenchmarkSeconds: number;
  effectiveSolveTimeSeconds: number;
  speedFactor: number;
  isClean: boolean;
  cleanBonusMultiplier: number;
  mistakesCount: number;
  hintsUsedCount: number;
  mistakeMultiplier: number;
  hintMultiplier: number;
}

/**
 * Computes a deterministic Solo Play score (0–10,000) and its breakdown.
 * Reuses `calculatePerformance` for effective solve time so mistakes and hints
 * carry the same penalties as competitive play, without touching rating state.
 * Returns null if the puzzle was not completed.
 */
export function calculateSoloScore(
  input: SoloScoreInput,
  config: SoloScoringConfig = DEFAULT_SOLO_SCORING_CONFIG
): SoloScoreResult | null {
  if (input.completed === false) {
    return null;
  }

  const profile = DIFFICULTY_PROFILES[input.tier];
  const expectedBenchmarkSeconds = profile.expectedBenchmarkSeconds;
  const mistakesCount = Math.max(0, input.mistakesCount);
  const hintsUsedCount = Math.max(0, input.hintsUsedCount);

  const performance = calculatePerformance({
    playerId: 'solo_player',
    rating: 0,
    finished: true,
    solveDurationSeconds: input.solveDurationSeconds,
    expectedBenchmarkSeconds,
    mistakesCount,
    hintsUsedCount,
    hasDifficultySpike: false,
    isAsync: false,
  });

  const rawSpeedFactor =
    expectedBenchmarkSeconds / performance.effectiveSolveTimeSeconds;
  const speedFactor = Math.min(
    config.maxSpeedFactor,
    Math.max(config.minSpeedFactor, rawSpeedFactor)
  );

  const isClean = mistakesCount === 0 && hintsUsedCount === 0;
  const cleanBonusMultiplier = isClean ? config.cleanBonusMultiplier : 1;
  const basePoints = config.basePoints[input.tier];

  const unclampedScore = Math.round(
    basePoints * speedFactor * cleanBonusMultiplier
  );
  const score = Math.min(
    config.maxScore,
    Math.max(config.minScore, unclampedScore)
  );

  return {
    score,
    tier: input.tier,
    basePoints,
    rawSpeedSeconds: performance.rawSpeedSeconds,
    expectedBenchmarkSeconds,
    effectiveSolveTimeSeconds: performance.effectiveSolveTimeSeconds,
    speedFactor,
    isClean,
    cleanBonusMultiplier,
    mistakesCount,
    hintsUsedCount,
    mistakeMultiplier: performance.mistakeMultiplier,
    hintMultiplier: performance.hintMultiplier,
  };
}
