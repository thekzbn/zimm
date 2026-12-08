import { DifficultyTier } from '../timely/types';
import { SoloScoreResult } from './soloScore';

export const SOLO_RECORDS_STORAGE_KEY = 'zimm_solo_records';
export const SOLO_RECORDS_SCHEMA_VERSION = 1;
export const MAX_SOLO_HISTORY_ENTRIES = 50;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface TierRecord {
  bestScore: number | null;
  fastestTimeSeconds: number | null;
  cleanSolves: number;
  totalSolves: number;
  currentCleanStreak: number;
}

export interface SoloHistoryEntry {
  id: string;
  tier: DifficultyTier;
  score: number;
  rawSpeedSeconds: number;
  mistakesCount: number;
  hintsUsedCount: number;
  isClean: boolean;
  completedAt: string;
}

export interface SoloRecordsState {
  version: number;
  tiers: Record<DifficultyTier, TierRecord>;
  history: SoloHistoryEntry[];
}

export interface RecordSolveOutcome {
  recorded: boolean;
  isNewBestScore: boolean;
  isNewFastestTime: boolean;
  previousBestScore: number | null;
  tierRecord: TierRecord;
}

const ALL_TIERS: DifficultyTier[] = ['beginner', 'intermediate', 'advanced', 'expert'];

export function createEmptyTierRecord(): TierRecord {
  return {
    bestScore: null,
    fastestTimeSeconds: null,
    cleanSolves: 0,
    totalSolves: 0,
    currentCleanStreak: 0,
  };
}

export function createEmptySoloRecords(): SoloRecordsState {
  return {
    version: SOLO_RECORDS_SCHEMA_VERSION,
    tiers: {
      beginner: createEmptyTierRecord(),
      intermediate: createEmptyTierRecord(),
      advanced: createEmptyTierRecord(),
      expert: createEmptyTierRecord(),
    },
    history: [],
  };
}

function isValidTierRecord(value: unknown): value is TierRecord {
  if (!value || typeof value !== 'object') return false;
  const r = value as Record<string, unknown>;
  const bestOk = r.bestScore === null || (typeof r.bestScore === 'number' && Number.isFinite(r.bestScore));
  const fastestOk =
    r.fastestTimeSeconds === null ||
    (typeof r.fastestTimeSeconds === 'number' && Number.isFinite(r.fastestTimeSeconds));
  const cleanOk = typeof r.cleanSolves === 'number' && Number.isFinite(r.cleanSolves) && r.cleanSolves >= 0;
  const totalOk = typeof r.totalSolves === 'number' && Number.isFinite(r.totalSolves) && r.totalSolves >= 0;
  const streakOk =
    typeof r.currentCleanStreak === 'number' &&
    Number.isFinite(r.currentCleanStreak) &&
    r.currentCleanStreak >= 0;

  return bestOk && fastestOk && cleanOk && totalOk && streakOk;
}

function isValidHistoryEntry(value: unknown): value is SoloHistoryEntry {
  if (!value || typeof value !== 'object') return false;
  const e = value as Record<string, unknown>;
  return (
    typeof e.id === 'string' &&
    typeof e.tier === 'string' &&
    ALL_TIERS.includes(e.tier as DifficultyTier) &&
    typeof e.score === 'number' &&
    Number.isFinite(e.score) &&
    typeof e.rawSpeedSeconds === 'number' &&
    Number.isFinite(e.rawSpeedSeconds) &&
    typeof e.mistakesCount === 'number' &&
    typeof e.hintsUsedCount === 'number' &&
    typeof e.isClean === 'boolean' &&
    typeof e.completedAt === 'string'
  );
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export class SoloRecordStore {
  private state: SoloRecordsState;
  private storage: StorageLike | null;
  private listeners: Set<() => void> = new Set();
  private lastStorageError: boolean = false;

  constructor(storage?: StorageLike | null) {
    this.storage = storage === undefined ? getDefaultStorage() : storage;
    this.state = this.load();
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    this.listeners.forEach((fn) => fn());
  }

  public hasStorageError(): boolean {
    return this.lastStorageError;
  }

  public getState(): SoloRecordsState {
    return this.state;
  }

  public getTierRecord(tier: DifficultyTier): TierRecord {
    return this.state.tiers[tier];
  }

  private load(): SoloRecordsState {
    if (!this.storage) {
      return createEmptySoloRecords();
    }

    try {
      const raw = this.storage.getItem(SOLO_RECORDS_STORAGE_KEY);
      if (!raw) {
        return createEmptySoloRecords();
      }

      const parsed = JSON.parse(raw) as unknown;
      if (!parsed || typeof parsed !== 'object') {
        return createEmptySoloRecords();
      }

      const candidate = parsed as Record<string, unknown>;
      if (candidate.version !== SOLO_RECORDS_SCHEMA_VERSION) {
        // Older or incompatible schema versions safely fall back to empty records.
        return createEmptySoloRecords();
      }

      if (!candidate.tiers || typeof candidate.tiers !== 'object') {
        return createEmptySoloRecords();
      }

      const rawTiers = candidate.tiers as Record<string, unknown>;
      const tiers = createEmptySoloRecords().tiers;
      for (const tier of ALL_TIERS) {
        if (!isValidTierRecord(rawTiers[tier])) {
          return createEmptySoloRecords();
        }
        tiers[tier] = { ...rawTiers[tier] };
      }

      const rawHistory = Array.isArray(candidate.history) ? candidate.history : [];
      const history = rawHistory
        .filter(isValidHistoryEntry)
        .slice(-MAX_SOLO_HISTORY_ENTRIES);

      this.lastStorageError = false;
      return {
        version: SOLO_RECORDS_SCHEMA_VERSION,
        tiers,
        history,
      };
    } catch {
      return createEmptySoloRecords();
    }
  }

  private save(): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(SOLO_RECORDS_STORAGE_KEY, JSON.stringify(this.state));
      this.lastStorageError = false;
    } catch {
      this.lastStorageError = true;
    }
  }

  public recordSolve(
    result: SoloScoreResult | null,
    completed: boolean = true
  ): RecordSolveOutcome {
    if (!completed || !result) {
      const fallbackTier = result?.tier ?? 'intermediate';
      return {
        recorded: false,
        isNewBestScore: false,
        isNewFastestTime: false,
        previousBestScore: this.state.tiers[fallbackTier].bestScore,
        tierRecord: this.state.tiers[fallbackTier],
      };
    }

    const prev = this.state.tiers[result.tier];
    const previousBestScore = prev.bestScore;
    const isNewBestScore = prev.bestScore === null || result.score > prev.bestScore;
    const isNewFastestTime =
      prev.fastestTimeSeconds === null ||
      result.rawSpeedSeconds < prev.fastestTimeSeconds;

    const updatedTier: TierRecord = {
      bestScore: isNewBestScore ? result.score : prev.bestScore,
      fastestTimeSeconds: isNewFastestTime
        ? result.rawSpeedSeconds
        : prev.fastestTimeSeconds,
      cleanSolves: prev.cleanSolves + (result.isClean ? 1 : 0),
      totalSolves: prev.totalSolves + 1,
      currentCleanStreak: result.isClean ? prev.currentCleanStreak + 1 : 0,
    };

    const entry: SoloHistoryEntry = {
      id: `solo_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      tier: result.tier,
      score: result.score,
      rawSpeedSeconds: result.rawSpeedSeconds,
      mistakesCount: result.mistakesCount,
      hintsUsedCount: result.hintsUsedCount,
      isClean: result.isClean,
      completedAt: new Date().toISOString(),
    };

    const nextHistory = [...this.state.history, entry].slice(
      -MAX_SOLO_HISTORY_ENTRIES
    );

    this.state = {
      version: SOLO_RECORDS_SCHEMA_VERSION,
      tiers: {
        ...this.state.tiers,
        [result.tier]: updatedTier,
      },
      history: nextHistory,
    };

    this.save();
    this.notify();

    return {
      recorded: true,
      isNewBestScore,
      isNewFastestTime,
      previousBestScore,
      tierRecord: updatedTier,
    };
  }
}

export const soloRecordStore = new SoloRecordStore();
