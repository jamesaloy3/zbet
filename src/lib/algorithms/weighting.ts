/**
 * User weighting for crowd price aggregation.
 *
 * Each prediction gets a weight so the crowd estimate leans on people who are
 * actually good at pricing — globally and, more importantly, in that market —
 * without letting a single elite user dominate a thin sample.
 *
 * weight = baseTrust
 *        + globalAccuracyComponent
 *        + localAccuracyComponent
 *        + recencyComponent
 *   (then capped)
 *
 * IMPROVE LATER: add similarity-of-property component, per-user calibration,
 * and Bayesian shrinkage toward the market mean for low-history users.
 */

import { clamp } from "./scoring";

export const MIN_TRUST_WEIGHT = 0.2; // everyone counts a little
export const MAX_USER_WEIGHT = 3.0; // cap so no one dominates

export interface WeightInput {
  /** Global weighted accuracy score 0..100. */
  globalSkill?: number | null;
  /** Local market accuracy score 0..100. */
  localSkill?: number | null;
  /** How much global history the user has (for trust ramp). */
  totalPredictions?: number | null;
  /** How much local history the user has. */
  localPredictions?: number | null;
  /** Age of the prediction in days (for recency decay). */
  ageDays?: number | null;
}

export function predictionWeight(input: WeightInput): number {
  const {
    globalSkill = 0,
    localSkill = null,
    totalPredictions = 0,
    localPredictions = 0,
    ageDays = 0,
  } = input;

  // Trust ramps up with history so brand-new users don't swing the crowd.
  const historyTrust = clamp((totalPredictions ?? 0) / 20, 0, 1); // full trust at 20 preds

  const globalComponent = ((globalSkill ?? 0) / 100) * 1.5 * historyTrust;

  let localComponent = 0;
  if (localSkill != null && (localPredictions ?? 0) >= 3) {
    const localTrust = clamp((localPredictions ?? 0) / 10, 0, 1);
    localComponent = (localSkill / 100) * 1.5 * localTrust;
  }

  // Recency: predictions lose ~half their extra weight after ~60 days.
  const recency = Math.exp(-(ageDays ?? 0) / 60);
  const recencyComponent = 0.3 * recency;

  const weight =
    MIN_TRUST_WEIGHT + globalComponent + localComponent + recencyComponent;

  return clamp(weight, MIN_TRUST_WEIGHT, MAX_USER_WEIGHT);
}
