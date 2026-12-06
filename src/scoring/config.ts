import { DifficultyTier } from '../timely/types';

/**
 * Tunable configuration for Solo Play scoring.
 * Kept strictly isolated from head-to-head competitive rating state.
 */
export interface SoloScoringConfig {
  basePoints: Record<DifficultyTier, number>;
  minSpeedFactor: number;
  maxSpeedFactor: number;
  cleanBonusMultiplier: number;
  minScore: number;
  maxScore: number;
}

export const DEFAULT_SOLO_SCORING_CONFIG: SoloScoringConfig = {
  basePoints: {
    beginner: 1000,
    intermediate: 2000,
    advanced: 3500,
    expert: 5000,
  },
  minSpeedFactor: 0.25,
  // 4/3 (~1.333...) ensures a clean expert solve at or beyond the speed cap is exactly 10,000.
  maxSpeedFactor: 4 / 3,
  cleanBonusMultiplier: 1.5,
  minScore: 0,
  maxScore: 10000,
};
