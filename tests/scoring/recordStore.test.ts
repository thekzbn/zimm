import { describe, expect, it } from 'vitest';
import {
  MAX_SOLO_HISTORY_ENTRIES,
  SOLO_RECORDS_STORAGE_KEY,
  SoloRecordStore,
  StorageLike,
} from '../../src/scoring/recordStore';
import { calculateSoloScore } from '../../src/scoring/soloScore';

function createMemoryStorage(initial: Record<string, string> = {}): StorageLike {
  const data = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
  };
}

describe('Solo Personal Records Store', () => {
  it('records a first completed solve and marks it as a new personal best', () => {
    const storage = createMemoryStorage();
    const store = new SoloRecordStore(storage);

    const scoreResult = calculateSoloScore({
      tier: 'beginner',
      solveDurationSeconds: 180,
      mistakesCount: 0,
      hintsUsedCount: 0,
      completed: true,
    });

    const outcome = store.recordSolve(scoreResult, true);
    expect(outcome.recorded).toBe(true);
    expect(outcome.isNewBestScore).toBe(true);
    expect(outcome.isNewFastestTime).toBe(true);
    expect(outcome.previousBestScore).toBeNull();
    expect(outcome.tierRecord.bestScore).toBe(scoreResult!.score);
    expect(outcome.tierRecord.fastestTimeSeconds).toBe(180);
    expect(outcome.tierRecord.cleanSolves).toBe(1);
    expect(outcome.tierRecord.totalSolves).toBe(1);
    expect(outcome.tierRecord.currentCleanStreak).toBe(1);
  });

  it('distinguishes between a new personal best and a lower score', () => {
    const storage = createMemoryStorage();
    const store = new SoloRecordStore(storage);

    const fastClean = calculateSoloScore({
      tier: 'intermediate',
      solveDurationSeconds: 270,
      mistakesCount: 0,
      hintsUsedCount: 0,
    });
    store.recordSolve(fastClean, true);

    const slower = calculateSoloScore({
      tier: 'intermediate',
      solveDurationSeconds: 450,
      mistakesCount: 0,
      hintsUsedCount: 0,
    });
    const secondOutcome = store.recordSolve(slower, true);

    expect(secondOutcome.isNewBestScore).toBe(false);
    expect(secondOutcome.isNewFastestTime).toBe(false);
    expect(secondOutcome.previousBestScore).toBe(fastClean!.score);
    expect(secondOutcome.tierRecord.bestScore).toBe(fastClean!.score);
    expect(secondOutcome.tierRecord.fastestTimeSeconds).toBe(270);
    expect(secondOutcome.tierRecord.totalSolves).toBe(2);
    expect(secondOutcome.tierRecord.currentCleanStreak).toBe(2);
  });

  it('resets the clean streak on a mistake or hint', () => {
    const storage = createMemoryStorage();
    const store = new SoloRecordStore(storage);

    const clean1 = calculateSoloScore({
      tier: 'advanced',
      solveDurationSeconds: 600,
      mistakesCount: 0,
      hintsUsedCount: 0,
    });
    const clean2 = calculateSoloScore({
      tier: 'advanced',
      solveDurationSeconds: 580,
      mistakesCount: 0,
      hintsUsedCount: 0,
    });
    store.recordSolve(clean1, true);
    store.recordSolve(clean2, true);
    expect(store.getTierRecord('advanced').currentCleanStreak).toBe(2);

    const withMistake = calculateSoloScore({
      tier: 'advanced',
      solveDurationSeconds: 550,
      mistakesCount: 1,
      hintsUsedCount: 0,
    });
    store.recordSolve(withMistake, true);
    expect(store.getTierRecord('advanced').currentCleanStreak).toBe(0);
    expect(store.getTierRecord('advanced').cleanSolves).toBe(2);

    const clean3 = calculateSoloScore({
      tier: 'advanced',
      solveDurationSeconds: 540,
      mistakesCount: 0,
      hintsUsedCount: 0,
    });
    store.recordSolve(clean3, true);
    expect(store.getTierRecord('advanced').currentCleanStreak).toBe(1);

    const withHint = calculateSoloScore({
      tier: 'advanced',
      solveDurationSeconds: 530,
      mistakesCount: 0,
      hintsUsedCount: 1,
    });
    store.recordSolve(withHint, true);
    expect(store.getTierRecord('advanced').currentCleanStreak).toBe(0);
  });

  it('caps recent history at 50 entries and drops the oldest first', () => {
    const storage = createMemoryStorage();
    const store = new SoloRecordStore(storage);

    for (let i = 1; i <= MAX_SOLO_HISTORY_ENTRIES + 10; i++) {
      const res = calculateSoloScore({
        tier: 'beginner',
        solveDurationSeconds: 180 + i,
        mistakesCount: 0,
        hintsUsedCount: 0,
      });
      store.recordSolve(res, true);
    }

    const history = store.getState().history;
    expect(history).toHaveLength(MAX_SOLO_HISTORY_ENTRIES);
    // First 10 entries (181..190) were dropped; oldest remaining is 191s
    expect(history[0].rawSpeedSeconds).toBe(191);
    expect(history[history.length - 1].rawSpeedSeconds).toBe(180 + MAX_SOLO_HISTORY_ENTRIES + 10);
  });

  it('safely falls back to empty records on corrupt or old-version data', () => {
    const corruptStorage = createMemoryStorage({
      [SOLO_RECORDS_STORAGE_KEY]: '{not valid json',
    });
    const corruptStore = new SoloRecordStore(corruptStorage);
    expect(corruptStore.getState().history).toHaveLength(0);
    expect(corruptStore.getTierRecord('expert').totalSolves).toBe(0);

    const oldVersionStorage = createMemoryStorage({
      [SOLO_RECORDS_STORAGE_KEY]: JSON.stringify({
        version: 0,
        tiers: {},
        history: [{ old: true }],
      }),
    });
    const oldStore = new SoloRecordStore(oldVersionStorage);
    expect(oldStore.getState().version).toBe(1);
    expect(oldStore.getState().history).toHaveLength(0);
    expect(oldStore.getTierRecord('beginner').bestScore).toBeNull();
  });

  it('records nothing for abandoned or incomplete puzzles', () => {
    const storage = createMemoryStorage();
    const store = new SoloRecordStore(storage);

    const incompleteResult = calculateSoloScore({
      tier: 'expert',
      solveDurationSeconds: 120,
      mistakesCount: 0,
      hintsUsedCount: 0,
      completed: false,
    });
    const outcomeNull = store.recordSolve(incompleteResult, false);
    expect(outcomeNull.recorded).toBe(false);

    const validScore = calculateSoloScore({
      tier: 'expert',
      solveDurationSeconds: 120,
      mistakesCount: 0,
      hintsUsedCount: 0,
      completed: true,
    });
    const outcomeIncompleteFlag = store.recordSolve(validScore, false);
    expect(outcomeIncompleteFlag.recorded).toBe(false);

    expect(store.getState().history).toHaveLength(0);
    expect(store.getTierRecord('expert').totalSolves).toBe(0);
  });
});
