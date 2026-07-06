import { describe, it, expect } from "vitest";
import {
  median,
  simpleAverage,
  weightedAverage,
  confidence,
  buildDistribution,
  aggregatePredictions,
} from "@/lib/algorithms/aggregate";
import { predictionWeight, MAX_USER_WEIGHT } from "@/lib/algorithms/weighting";

describe("median / simpleAverage", () => {
  it("computes median for odd and even lengths", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([1, 2, 3, 4])).toBe(2.5);
    expect(median([])).toBeNull();
  });
  it("computes simple average", () => {
    expect(simpleAverage([100, 200, 300])).toBe(200);
    expect(simpleAverage([])).toBeNull();
  });
});

describe("weightedAverage", () => {
  it("weights higher-weight predictions more", () => {
    const wa = weightedAverage([
      { value: 100, weight: 1 },
      { value: 300, weight: 3 },
    ]);
    // (100*1 + 300*3) / 4 = 250
    expect(wa).toBe(250);
  });
  it("falls back to simple average when weights are zero", () => {
    const wa = weightedAverage([
      { value: 100, weight: 0 },
      { value: 200, weight: 0 },
    ]);
    expect(wa).toBe(150);
  });
});

describe("confidence", () => {
  it("increases with sample size", () => {
    const few = confidence([{ value: 1, weight: 1, skill: 50 }]);
    const many = confidence(Array.from({ length: 30 }, () => ({ value: 1, weight: 1, skill: 50 })));
    expect(many).toBeGreaterThan(few);
    expect(many).toBeLessThanOrEqual(100);
  });
});

describe("buildDistribution", () => {
  it("buckets values and counts them", () => {
    const dist = buildDistribution([100, 150, 200, 250, 300], 5);
    const total = dist.reduce((s, b) => s + b.count, 0);
    expect(total).toBe(5);
  });
});

describe("weighting", () => {
  it("caps user weight so no one dominates", () => {
    const w = predictionWeight({ globalSkill: 100, localSkill: 100, totalPredictions: 1000, localPredictions: 1000, ageDays: 0 });
    expect(w).toBeLessThanOrEqual(MAX_USER_WEIGHT);
  });
  it("gives new users only the minimum trust weight-ish", () => {
    const newbie = predictionWeight({ globalSkill: 0, totalPredictions: 0 });
    const vet = predictionWeight({ globalSkill: 90, totalPredictions: 100 });
    expect(vet).toBeGreaterThan(newbie);
  });
});

describe("aggregatePredictions", () => {
  it("flags low sample and does not let one elite user dominate a big crowd", () => {
    const preds = [
      { value: 1_000_000, weight: MAX_USER_WEIGHT, skill: 100 },
      ...Array.from({ length: 20 }, () => ({ value: 500_000, weight: 1, skill: 40 })),
    ];
    const agg = aggregatePredictions(preds);
    expect(agg.lowSampleFlag).toBe(false);
    // Weighted average should stay much closer to the crowd (500k) than the outlier (1M).
    expect(agg.weightedAverage!).toBeLessThan(650_000);
    expect(agg.numberOfPredictions).toBe(21);
    expect(agg.bestPredictorEstimate).toBe(1_000_000);
  });

  it("flags low sample for tiny crowds", () => {
    const agg = aggregatePredictions([{ value: 500_000, weight: 1, skill: 50 }]);
    expect(agg.lowSampleFlag).toBe(true);
  });
});
