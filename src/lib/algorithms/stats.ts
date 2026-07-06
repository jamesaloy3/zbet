/**
 * User & market stat updates.
 *
 * These are pure helpers that take the previous denormalized stats plus the
 * full list of a user's percentage errors and return the new stats. Recomputing
 * from the full error list keeps medians correct and avoids drift; for the MVP
 * the per-user prediction counts are small enough that this is cheap.
 *
 * IMPROVE LATER: switch to streaming/online estimators (e.g. reservoir sampling
 * for the median) if per-user prediction volume grows large.
 */

import { accuracyScoreFromError, clamp } from "./scoring";
import { median } from "./aggregate";

export interface UserStatsInput {
  /** All scored percentage errors for the user (fractions, e.g. 0.08). */
  percentageErrors: number[];
  /** All scored absolute errors (dollars). */
  absoluteErrors: number[];
  /** Sum of all per-guess scores earned (including unscored counts as 0). */
  totalScore: number;
  /** Total predictions made (scored + unscored). */
  totalPredictions: number;
}

export interface UserStatsResult {
  totalPredictions: number;
  scoredPredictions: number;
  averageAbsoluteError: number;
  averagePercentageError: number;
  medianPercentageError: number;
  weightedAccuracyScore: number;
  totalScore: number;
  level: number;
}

export function computeUserStats(input: UserStatsInput): UserStatsResult {
  const { percentageErrors, absoluteErrors, totalScore, totalPredictions } = input;
  const scored = percentageErrors.length;

  const avgPct = scored > 0 ? mean(percentageErrors) : 0;
  const avgAbs = absoluteErrors.length > 0 ? mean(absoluteErrors) : 0;
  const medPct = scored > 0 ? median(percentageErrors) ?? 0 : 0;

  // Weighted accuracy: emphasize recent-ish performance by weighting the mean
  // error and median together, then convert to a 0..100 skill score.
  const blendedError = scored > 0 ? 0.6 * avgPct + 0.4 * medPct : 1;
  const weightedAccuracyScore = scored > 0 ? accuracyScoreFromError(blendedError) : 0;

  return {
    totalPredictions,
    scoredPredictions: scored,
    averageAbsoluteError: round2(avgAbs),
    averagePercentageError: round4(avgPct),
    medianPercentageError: round4(medPct),
    weightedAccuracyScore,
    totalScore,
    level: levelFromScore(totalScore),
  };
}

export interface MarketSkillInput {
  percentageErrors: number[];
}

export interface MarketSkillResult {
  numberOfPredictions: number;
  averagePercentageError: number;
  weightedAccuracyScore: number;
}

export function computeMarketSkill(input: MarketSkillInput): MarketSkillResult {
  const errs = input.percentageErrors;
  const n = errs.length;
  const avg = n > 0 ? mean(errs) : 0;
  return {
    numberOfPredictions: n,
    averagePercentageError: round4(avg),
    weightedAccuracyScore: n > 0 ? accuracyScoreFromError(avg) : 0,
  };
}

/** Simple XP-style leveling: each level needs progressively more total score. */
export function levelFromScore(totalScore: number): number {
  // Level n requires 500 * n * (n-1) / 2 cumulative points (triangular).
  let level = 1;
  while (totalScore >= 250 * level * (level + 1)) level += 1;
  return clamp(level, 1, 99);
}

function mean(values: number[]): number {
  return values.reduce((a, b) => a + b, 0) / values.length;
}
function round2(v: number): number {
  return Math.round(v * 100) / 100;
}
function round4(v: number): number {
  return Math.round(v * 10000) / 10000;
}
