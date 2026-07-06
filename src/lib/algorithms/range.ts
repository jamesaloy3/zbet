/**
 * Dynamic price range generation.
 *
 * We show the player a bounded set of price options centered on the baseline
 * estimate. The *width* of that range adapts to the player's skill so that
 * beginners get a forgiving, engaging experience while strong pricers get a
 * tighter, more challenging (and more informative) range.
 *
 * Width is driven by two things:
 *   - Global skill (weightedAccuracyScore 0..100).
 *   - Local skill in the property's market (if the player has enough history).
 * Lower-confidence baselines widen the range so a shaky baseline doesn't make
 * the correct answer fall outside the options.
 *
 * IMPROVE LATER: adapt `step` granularity by market price level, and use the
 * player's historical *bias* (systematically high/low) to offset the center.
 */

import { clamp } from "./scoring";

export interface RangeInput {
  baselineEstimate: number;
  baselineConfidence?: number; // 0..1
  /** Global skill score 0..100 (0/undefined for brand-new users). */
  globalSkill?: number | null;
  /** Local market skill score 0..100, if the user has enough history. */
  localSkill?: number | null;
  /** Number of predictions the user has made globally. */
  totalPredictions?: number | null;
  /** Number of predictions the user has made in this market. */
  localPredictions?: number | null;
}

export interface RangeResult {
  min: number;
  max: number;
  step: number;
  /** Fractional half-width used, e.g. 0.5 == ±50%. */
  spread: number;
  options: number[];
}

// Minimum history before we start trusting a player enough to tighten ranges.
export const MIN_HISTORY_FOR_TIGHTENING = 5;
export const MIN_LOCAL_HISTORY = 5;

/**
 * Map a 0..100 skill score to a fractional half-width (spread).
 *   new / unknown -> 0.50 (±50%)
 *   moderate      -> ~0.30
 *   strong        -> ~0.15
 *   elite         -> 0.10 (±10%)
 */
export function spreadFromSkill(skill: number): number {
  const s = clamp(skill, 0, 100);
  // Linear interpolation from 0.50 (skill 0) down to 0.10 (skill 100).
  return 0.5 - (s / 100) * 0.4;
}

export function generateRange(input: RangeInput): RangeResult {
  const {
    baselineEstimate,
    baselineConfidence = 0.5,
    globalSkill,
    localSkill,
    totalPredictions = 0,
    localPredictions = 0,
  } = input;

  let spread: number;

  const hasGlobalHistory = (totalPredictions ?? 0) >= MIN_HISTORY_FOR_TIGHTENING;
  const hasLocalHistory = (localPredictions ?? 0) >= MIN_LOCAL_HISTORY;

  if (!hasGlobalHistory) {
    // Brand-new users always get the widest, friendliest range.
    spread = 0.5;
  } else {
    const globalSpread = spreadFromSkill(globalSkill ?? 0);
    // Strong local performers earn an extra-tight range in that market.
    if (hasLocalHistory && localSkill != null) {
      const localSpread = spreadFromSkill(localSkill);
      // Trust the more specific (local) signal a bit more.
      spread = 0.4 * globalSpread + 0.6 * localSpread;
    } else {
      spread = globalSpread;
    }
  }

  // A low-confidence baseline widens the range so the true price stays inside.
  const confidencePenalty = (1 - clamp(baselineConfidence, 0, 1)) * 0.2;
  spread = clamp(spread + confidencePenalty, 0.08, 0.6);

  const rawMin = baselineEstimate * (1 - spread);
  const rawMax = baselineEstimate * (1 + spread);

  const step = niceStep((rawMax - rawMin) / 12);
  const min = Math.max(step, Math.floor(rawMin / step) * step);
  const max = Math.ceil(rawMax / step) * step;

  const options: number[] = [];
  for (let v = min; v <= max; v += step) options.push(v);

  return { min, max, step, spread, options };
}

/** Round a raw step to a friendly, human-readable increment. */
export function niceStep(raw: number): number {
  if (raw <= 0) return 1000;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const candidates = [1, 2, 2.5, 5, 10].map((m) => m * pow);
  for (const c of candidates) {
    if (c >= raw) return Math.round(c);
  }
  return Math.round(10 * pow);
}
