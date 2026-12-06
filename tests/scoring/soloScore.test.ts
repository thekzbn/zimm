import { describe, expect, it } from 'vitest';
import { DEFAULT_SOLO_SCORING_CONFIG } from '../../src/scoring/config';
import { calculateSoloScore } from '../../src/scoring/soloScore';
import { DIFFICULTY_PROFILES } from '../../src/timely/profiles';
import { DifficultyTier } from '../../src/timely/types';

describe('Solo Scoring Module', () => {
  it('computes expected scores at benchmark speed for each tier', () => {
    const tiers: DifficultyTier[] = ['beginner', 'intermediate', 'advanced', 'expert'];

    for (const tier of tiers) {
      const benchmark = DIFFICULTY_PROFILES[tier].expectedBenchmarkSeconds;
      const base = DEFAULT_SOLO_SCORING_CONFIG.basePoints[tier];
      const result = calculateSoloScore({
        tier,
        solveDurationSeconds: benchmark,
        mistakesCount: 0,
        hintsUsedCount: 0,
        completed: true,
      });

      expect(result).not.toBeNull();
      expect(result!.basePoints).toBe(base);
      expect(result!.speedFactor).toBeCloseTo(1, 5);
      expect(result!.isClean).toBe(true);
      expect(result!.cleanBonusMultiplier).toBe(1.5);
      expect(result!.score).toBe(Math.round(base * 1.5));
    }
  });

  it('clamps speedFactor at both lower (0.25) and upper (4/3) bounds', () => {
    const benchmark = DIFFICULTY_PROFILES.intermediate.expectedBenchmarkSeconds; // 360s

    // Very slow solve: 360 / 3600 = 0.1 -> clamped to 0.25
    const slow = calculateSoloScore({
      tier: 'intermediate',
      solveDurationSeconds: 3600,
      mistakesCount: 0,
      hintsUsedCount: 0,
      completed: true,
    });
    expect(slow!.speedFactor).toBe(0.25);
    expect(slow!.score).toBe(Math.round(2000 * 0.25 * 1.5)); // 750

    // Very fast solve: 360 / 60 = 6.0 -> clamped to 4/3
    const fast = calculateSoloScore({
      tier: 'intermediate',
      solveDurationSeconds: 60,
      mistakesCount: 0,
      hintsUsedCount: 0,
      completed: true,
    });
    expect(fast!.speedFactor).toBeCloseTo(4 / 3, 6);
    expect(fast!.score).toBe(4000);
  });

  it('awards the clean bonus (1.5x) only when mistakes and hints are both zero', () => {
    const benchmark = DIFFICULTY_PROFILES.advanced.expectedBenchmarkSeconds;

    const clean = calculateSoloScore({
      tier: 'advanced',
      solveDurationSeconds: benchmark,
      mistakesCount: 0,
      hintsUsedCount: 0,
    });
    expect(clean!.isClean).toBe(true);
    expect(clean!.cleanBonusMultiplier).toBe(1.5);

    const withMistake = calculateSoloScore({
      tier: 'advanced',
      solveDurationSeconds: benchmark,
      mistakesCount: 1,
      hintsUsedCount: 0,
    });
    expect(withMistake!.isClean).toBe(false);
    expect(withMistake!.cleanBonusMultiplier).toBe(1);

    const withHint = calculateSoloScore({
      tier: 'advanced',
      solveDurationSeconds: benchmark,
      mistakesCount: 0,
      hintsUsedCount: 1,
    });
    expect(withHint!.isClean).toBe(false);
    expect(withHint!.cleanBonusMultiplier).toBe(1);
  });

  it('caps a clean expert solve at or beyond the speed cap at exactly 10,000', () => {
    const expertBenchmark = DIFFICULTY_PROFILES.expert.expectedBenchmarkSeconds; // 900s
    const atCap = calculateSoloScore({
      tier: 'expert',
      solveDurationSeconds: expertBenchmark * 0.75, // 675s -> speedFactor = 4/3
      mistakesCount: 0,
      hintsUsedCount: 0,
    });
    expect(atCap!.score).toBe(10000);

    const beyondCap = calculateSoloScore({
      tier: 'expert',
      solveDurationSeconds: 120,
      mistakesCount: 0,
      hintsUsedCount: 0,
    });
    expect(beyondCap!.score).toBe(10000);
  });

  it('lowers the score when mistakes or hints increase effective solve time', () => {
    const benchmark = DIFFICULTY_PROFILES.beginner.expectedBenchmarkSeconds;

    const oneMistake = calculateSoloScore({
      tier: 'beginner',
      solveDurationSeconds: benchmark,
      mistakesCount: 1,
      hintsUsedCount: 0,
    });
    const threeMistakes = calculateSoloScore({
      tier: 'beginner',
      solveDurationSeconds: benchmark,
      mistakesCount: 3,
      hintsUsedCount: 0,
    });
    const oneHint = calculateSoloScore({
      tier: 'beginner',
      solveDurationSeconds: benchmark,
      mistakesCount: 0,
      hintsUsedCount: 1,
    });

    expect(oneMistake!.effectiveSolveTimeSeconds).toBeGreaterThan(benchmark);
    expect(threeMistakes!.score).toBeLessThan(oneMistake!.score);
    expect(oneHint!.score).toBeLessThan(oneMistake!.score);
  });

  it('returns null when the puzzle is not completed', () => {
    const incomplete = calculateSoloScore({
      tier: 'expert',
      solveDurationSeconds: 100,
      mistakesCount: 0,
      hintsUsedCount: 0,
      completed: false,
    });

    expect(incomplete).toBeNull();
  });
});
