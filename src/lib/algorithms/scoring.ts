/**
 * Scoring logic for StreetPricer.
 *
 * The scoring model is intentionally simple and understandable for the MVP.
 * Everything is driven by *percentage error* (how far the guess was from the
 * actual price, as a fraction of the actual price). Points decay smoothly as
 * error grows, with small bonuses for tight ranges, hard properties, and for
 * beating the crowd.
 *
 * IMPROVE LATER: replace the piecewise/exponential decay with a calibrated
 * curve learned from real data, and incorporate confidence + time-to-guess.
 */

export const MAX_BASE_SCORE = 100;

export type AccuracyBand = "elite" | "excellent" | "good" | "average" | "low";

/** Absolute percentage error as a fraction (0.05 == 5% off). */
export function percentageError(predicted: number, actual: number): number {
  if (!actual || actual <= 0) return Number.POSITIVE_INFINITY;
  return Math.abs(predicted - actual) / actual;
}

export function absoluteError(predicted: number, actual: number): number {
  return Math.abs(predicted - actual);
}

/** Human-friendly accuracy band from a fractional percentage error. */
export function accuracyBand(pctError: number): AccuracyBand {
  if (pctError < 0.02) return "elite";
  if (pctError < 0.05) return "excellent";
  if (pctError < 0.1) return "good";
  if (pctError < 0.2) return "average";
  return "low";
}

/**
 * Base points from percentage error using exponential decay.
 *
 * score = 100 * e^(-k * pctError)
 *
 * k is chosen so the curve roughly matches the desired accuracy bands:
 *   ~0%  -> 100
 *   2%   -> ~85 (elite)
 *   5%   -> ~67 (excellent)
 *   10%  -> ~45 (good)
 *   20%  -> ~20 (average)
 *   >30% -> single digits (low)
 */
export function baseScoreFromError(pctError: number): number {
  if (!Number.isFinite(pctError)) return 0;
  const k = 8;
  const raw = MAX_BASE_SCORE * Math.exp(-k * pctError);
  return clamp(Math.round(raw), 0, MAX_BASE_SCORE);
}

export interface ScoreInput {
  predictedPrice: number;
  actualPrice: number;
  rangeMin: number;
  rangeMax: number;
  /** Baseline estimate the range was built around (for difficulty). */
  baselineEstimate?: number | null;
  /** Crowd estimate to compare against, if available. */
  crowdEstimate?: number | null;
}

export interface ScoreResult {
  score: number;
  baseScore: number;
  tightRangeBonus: number;
  difficultyBonus: number;
  beatCrowdBonus: number;
  absoluteError: number;
  percentageError: number;
  band: AccuracyBand;
  beatCrowd: boolean;
}

/**
 * Compute the full score for a prediction against a known actual price.
 *
 * Bonuses:
 *  - tightRangeBonus:   narrower shown ranges are harder, so reward accuracy
 *                       on them. Scaled by how tight the range was.
 *  - difficultyBonus:   properties whose actual price deviates a lot from the
 *                       baseline estimate are "surprising" and harder to price.
 *  - beatCrowdBonus:    reward guesses closer to the actual than the crowd.
 */
export function computeScore(input: ScoreInput): ScoreResult {
  const { predictedPrice, actualPrice, rangeMin, rangeMax } = input;

  const pctError = percentageError(predictedPrice, actualPrice);
  const absErr = absoluteError(predictedPrice, actualPrice);
  const band = accuracyBand(pctError);
  const baseScore = baseScoreFromError(pctError);

  // Tightness = how narrow the shown range was relative to its midpoint.
  // Wider ranges are easier, so their bonus approaches 0.
  const mid = (rangeMin + rangeMax) / 2 || 1;
  const rangeWidthFraction = mid > 0 ? (rangeMax - rangeMin) / mid : 1;
  // A ±15% range has width fraction ~0.3; a ±50% range ~1.0.
  const tightness = clamp(1 - rangeWidthFraction, 0, 1); // 0 (wide) .. ~0.7 (tight)
  const tightRangeBonus = Math.round((baseScore / MAX_BASE_SCORE) * tightness * 20);

  // Difficulty: how far the actual deviated from the baseline estimate.
  let difficultyBonus = 0;
  if (input.baselineEstimate && input.baselineEstimate > 0) {
    const surprise = Math.abs(actualPrice - input.baselineEstimate) / input.baselineEstimate;
    // Only reward accuracy on genuinely surprising properties.
    const difficulty = clamp(surprise - 0.1, 0, 0.5) / 0.5; // 0..1
    difficultyBonus = Math.round((baseScore / MAX_BASE_SCORE) * difficulty * 15);
  }

  // Beat the crowd: closer to actual than the crowd's current estimate.
  let beatCrowd = false;
  let beatCrowdBonus = 0;
  if (input.crowdEstimate && input.crowdEstimate > 0) {
    const crowdErr = Math.abs(input.crowdEstimate - actualPrice);
    if (absErr < crowdErr) {
      beatCrowd = true;
      beatCrowdBonus = 10;
    }
  }

  const score = baseScore + tightRangeBonus + difficultyBonus + beatCrowdBonus;

  return {
    score,
    baseScore,
    tightRangeBonus,
    difficultyBonus,
    beatCrowdBonus,
    absoluteError: absErr,
    percentageError: pctError,
    band,
    beatCrowd,
  };
}

/**
 * Convert a percentage error into a 0..100 "skill" contribution. Used to build
 * a user's weightedAccuracyScore (higher is better). This is distinct from the
 * per-guess score above because it is bounded and comparable across users.
 */
export function accuracyScoreFromError(pctError: number): number {
  if (!Number.isFinite(pctError)) return 0;
  // Linear-ish falloff: 0% -> 100, 25%+ -> 0.
  return clamp(Math.round(100 * (1 - pctError / 0.25)), 0, 100);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
