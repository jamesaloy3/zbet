/**
 * Crowd price aggregation.
 *
 * Given a set of predictions (each with a value and a weight derived from
 * `weighting.ts`), produce the crowd-sourced signals the app exposes:
 *   - simple average, median, weighted average, best-predictor estimate
 *   - a prediction distribution histogram
 *   - a 0..100 confidence score based on sample size + predictor skill
 *
 * The weighted average deliberately does NOT overfit to one elite user: user
 * weights are capped upstream, and when the sample is tiny we flag low
 * confidence so consumers can treat the number cautiously.
 */

export interface WeightedPrediction {
  value: number;
  weight: number;
  /** Predictor's global skill 0..100 (for confidence + best estimate). */
  skill?: number;
}

export interface DistributionBucket {
  label: string;
  min: number;
  max: number;
  count: number;
}

export interface AggregateResult {
  simpleAverage: number | null;
  median: number | null;
  weightedAverage: number | null;
  bestPredictorEstimate: number | null;
  numberOfPredictions: number;
  averageUserSkill: number | null;
  confidenceScore: number; // 0..100
  distribution: DistributionBucket[];
  /** True when so few predictions exist the number may be dominated by one user. */
  lowSampleFlag: boolean;
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

export function simpleAverage(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function weightedAverage(preds: WeightedPrediction[]): number | null {
  if (preds.length === 0) return null;
  const totalWeight = preds.reduce((sum, p) => sum + p.weight, 0);
  if (totalWeight <= 0) return simpleAverage(preds.map((p) => p.value));
  const weightedSum = preds.reduce((sum, p) => sum + p.value * p.weight, 0);
  return weightedSum / totalWeight;
}

/**
 * Confidence 0..100 grows with sample size and average predictor skill.
 * A handful of guesses caps out low; a large, skilled crowd approaches 100.
 */
export function confidence(preds: WeightedPrediction[]): number {
  const n = preds.length;
  if (n === 0) return 0;
  // Sample-size component: saturating curve, ~50 at n=5, ~80 at n=20.
  const sampleComponent = (n / (n + 5)) * 100;
  const avgSkill =
    preds.reduce((s, p) => s + (p.skill ?? 0), 0) / n; // 0..100
  // Blend: sample size matters most, skill nudges it.
  const blended = 0.7 * sampleComponent + 0.3 * avgSkill;
  return Math.round(Math.max(0, Math.min(100, blended)));
}

export function buildDistribution(
  values: number[],
  bucketCount = 6,
): DistributionBucket[] {
  if (values.length === 0) return [];
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (min === max) {
    return [{ label: format(min), min, max, count: values.length }];
  }
  const width = (max - min) / bucketCount;
  const buckets: DistributionBucket[] = Array.from({ length: bucketCount }, (_, i) => {
    const bMin = min + i * width;
    const bMax = i === bucketCount - 1 ? max : bMin + width;
    return {
      label: `${format(bMin)}–${format(bMax)}`,
      min: bMin,
      max: bMax,
      count: 0,
    };
  });
  for (const v of values) {
    let idx = Math.floor((v - min) / width);
    if (idx >= bucketCount) idx = bucketCount - 1;
    if (idx < 0) idx = 0;
    buckets[idx].count += 1;
  }
  return buckets;
}

export function aggregatePredictions(
  preds: WeightedPrediction[],
): AggregateResult {
  const values = preds.map((p) => p.value);
  const n = preds.length;

  // Best-predictor estimate: value from the single highest-skill predictor.
  let bestPredictorEstimate: number | null = null;
  if (n > 0) {
    const best = preds.reduce((a, b) => ((b.skill ?? 0) > (a.skill ?? 0) ? b : a));
    bestPredictorEstimate = best.value;
  }

  const avgSkill =
    n > 0 ? preds.reduce((s, p) => s + (p.skill ?? 0), 0) / n : null;

  return {
    simpleAverage: simpleAverage(values),
    median: median(values),
    weightedAverage: weightedAverage(preds),
    bestPredictorEstimate,
    numberOfPredictions: n,
    averageUserSkill: avgSkill,
    confidenceScore: confidence(preds),
    distribution: buildDistribution(values),
    lowSampleFlag: n < 3,
  };
}

function format(v: number): string {
  return `$${Math.round(v / 1000)}k`;
}
