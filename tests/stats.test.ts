import { describe, it, expect } from "vitest";
import { computeUserStats, computeMarketSkill, levelFromScore } from "@/lib/algorithms/stats";
import { estimateBaseline } from "@/lib/algorithms/baseline";

describe("computeUserStats", () => {
  it("aggregates errors and derives skill + level", () => {
    const stats = computeUserStats({
      percentageErrors: [0.02, 0.04, 0.06],
      absoluteErrors: [10_000, 20_000, 30_000],
      totalScore: 260,
      totalPredictions: 3,
    });
    expect(stats.scoredPredictions).toBe(3);
    expect(stats.averagePercentageError).toBeCloseTo(0.04, 5);
    expect(stats.averageAbsoluteError).toBe(20_000);
    expect(stats.weightedAccuracyScore).toBeGreaterThan(70);
    expect(stats.level).toBeGreaterThanOrEqual(1);
  });

  it("handles a user with no scored predictions", () => {
    const stats = computeUserStats({
      percentageErrors: [],
      absoluteErrors: [],
      totalScore: 0,
      totalPredictions: 1,
    });
    expect(stats.weightedAccuracyScore).toBe(0);
    expect(stats.totalPredictions).toBe(1);
    expect(stats.scoredPredictions).toBe(0);
  });
});

describe("computeMarketSkill", () => {
  it("returns zeroed skill for empty markets", () => {
    expect(computeMarketSkill({ percentageErrors: [] }).weightedAccuracyScore).toBe(0);
  });
  it("gives high skill for low error", () => {
    expect(computeMarketSkill({ percentageErrors: [0.01, 0.02] }).weightedAccuracyScore).toBeGreaterThan(85);
  });
});

describe("levelFromScore", () => {
  it("is monotonic non-decreasing", () => {
    let prev = 0;
    for (const s of [0, 500, 2000, 5000, 20000]) {
      const lvl = levelFromScore(s);
      expect(lvl).toBeGreaterThanOrEqual(prev);
      prev = lvl;
    }
  });
});

describe("estimateBaseline", () => {
  it("prefers last sale price adjusted for appreciation", () => {
    const r = estimateBaseline({ lastSalePrice: 400_000, lastSaleDate: "2020-01-01", now: new Date("2024-01-01") });
    expect(r.source).toBe("last_sale_adjusted");
    expect(r.estimate).toBeGreaterThan(400_000); // appreciated over ~4 years
  });
  it("falls back to assessed value with a gross-up", () => {
    const r = estimateBaseline({ assessedValue: 340_000 });
    expect(r.source).toBe("assessed_value");
    expect(r.estimate).toBeGreaterThan(340_000);
  });
  it("uses price-per-sqft when only sqft is known", () => {
    const r = estimateBaseline({ squareFootage: 2000 });
    expect(r.source).toBe("price_per_sqft");
    expect(r.estimate).toBeGreaterThan(0);
  });
  it("falls back to a market default with lowest confidence", () => {
    const r = estimateBaseline({});
    expect(r.source).toBe("market_default");
    expect(r.confidence).toBeLessThan(0.5);
  });
});
