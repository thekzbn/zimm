# Solo Scoring & Personal Records Technical Reference

> **Engineering Notice:** This document is an internal technical reference. Do not expose internal engine names (`tiMely`, `Endgame`) in player-facing UI or user copy.

---

## 1. Scoring Formula

Solo Play scoring is implemented in [`src/scoring/soloScore.ts`](../src/scoring/soloScore.ts#L1-L95) with tunable constants in [`src/scoring/config.ts`](../src/scoring/config.ts#L1-L29). It is strictly isolated from competitive rating state and reserve pool ledgers.

1. **Effective Solve Time:** Reuses `calculatePerformance` from [`src/endgame/performance.ts`](../src/endgame/performance.ts#L13-L36) so mistake and hint penalties match head-to-head play, using `expectedBenchmarkSeconds` from [`src/timely/profiles.ts`](../src/timely/profiles.ts#L3-L49).
2. **Base Points by Tier:**
   - `beginner`: `1,000`
   - `intermediate`: `2,000`
   - `advanced`: `3,500`
   - `expert`: `5,000`
3. **Speed Factor:**
   $$\text{speedFactor} = \text{clamp}\left(\frac{\text{expectedBenchmarkSeconds}}{\text{effectiveSolveTimeSeconds}},\; 0.25,\; \frac{4}{3}\right)$$
   Using $\frac{4}{3}$ (`1.333...`) as the upper cap ensures a clean `expert` solve at or beyond the speed cap scores exactly `10,000`.
4. **Clean Bonus:** `1.5` when `mistakesCount === 0` and `hintsUsedCount === 0`; otherwise `1.0`.
5. **Final Score:**
   $$\text{score} = \text{clamp}\big(\text{round}(\text{basePoints} \times \text{speedFactor} \times \text{cleanBonus}),\; 0,\; 10000\big)$$
6. **Completion Guard:** Incomplete, abandoned, or mid-game-restarted puzzles (`completed === false`) return `null` and record nothing. Pencil notes never affect score or records.

---

## 2. Personal Records Persistence

Persistence is managed by `SoloRecordStore` in [`src/scoring/recordStore.ts`](../src/scoring/recordStore.ts#L1-L281):

- **Storage Key & Schema:** `zimm_solo_records` at `SOLO_RECORDS_SCHEMA_VERSION = 1`.
- **Per-Tier Metrics:** `bestScore`, `fastestTimeSeconds`, `cleanSolves`, `totalSolves`, and `currentCleanStreak`.
- **Bounded History:** Retains up to `MAX_SOLO_HISTORY_ENTRIES = 50` entries, dropping the oldest entries first.
- **Resilience:** Missing, corrupt JSON, or non-matching schema versions safely fall back to empty records (`createEmptySoloRecords()`).
