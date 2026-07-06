import { describe, it, expect } from "vitest";
import {
  percentageError,
  accuracyBand,
  baseScoreFromError,
  computeScore,
  accuracyScoreFromError,
} from "@/lib/algorithms/scoring";

describe("percentageError", () => {
  it("computes fractional error", () => {
    expect(percentageError(110, 100)).toBeCloseTo(0.1);
    expect(percentageError(90, 100)).toBeCloseTo(0.1);
  });
  it("returns Infinity for non-positive actuals", () => {
    expect(percentageError(100, 0)).toBe(Infinity);
  });
});

describe("accuracyBand", () => {
  it("maps errors to bands", () => {
    expect(accuracyBand(0.01)).toBe("elite");
    expect(accuracyBand(0.03)).toBe("excellent");
    expect(accuracyBand(0.08)).toBe("good");
    expect(accuracyBand(0.15)).toBe("average");
    expect(accuracyBand(0.4)).toBe("low");
  });
});

describe("baseScoreFromError", () => {
  it("gives ~100 for perfect and decays", () => {
    expect(baseScoreFromError(0)).toBe(100);
    expect(baseScoreFromError(0.05)).toBeLessThan(100);
    expect(baseScoreFromError(0.05)).toBeGreaterThan(baseScoreFromError(0.2));
    expect(baseScoreFromError(Infinity)).toBe(0);
  });
});

describe("computeScore", () => {
  it("scores a near-perfect guess highly and awards beat-crowd", () => {
    const r = computeScore({
      predictedPrice: 500_000,
      actualPrice: 505_000,
      rangeMin: 300_000,
      rangeMax: 700_000,
      baselineEstimate: 500_000,
      crowdEstimate: 450_000,
    });
    expect(r.band).toBe("elite");
    expect(r.score).toBeGreaterThan(60);
    expect(r.beatCrowd).toBe(true);
    expect(r.beatCrowdBonus).toBe(10);
  });

  it("gives a tight-range bonus and higher score for narrow ranges", () => {
    const wide = computeScore({
      predictedPrice: 500_000,
      actualPrice: 500_000,
      rangeMin: 250_000,
      rangeMax: 750_000,
    });
    const tight = computeScore({
      predictedPrice: 500_000,
      actualPrice: 500_000,
      rangeMin: 450_000,
      rangeMax: 550_000,
    });
    expect(tight.tightRangeBonus).toBeGreaterThan(wide.tightRangeBonus);
    expect(tight.score).toBeGreaterThanOrEqual(wide.score);
  });

  it("does not award beat-crowd when crowd is closer", () => {
    const r = computeScore({
      predictedPrice: 400_000,
      actualPrice: 500_000,
      rangeMin: 300_000,
      rangeMax: 700_000,
      crowdEstimate: 495_000,
    });
    expect(r.beatCrowd).toBe(false);
    expect(r.beatCrowdBonus).toBe(0);
  });
});

describe("accuracyScoreFromError", () => {
  it("is 100 at zero error and 0 beyond 25%", () => {
    expect(accuracyScoreFromError(0)).toBe(100);
    expect(accuracyScoreFromError(0.25)).toBe(0);
    expect(accuracyScoreFromError(0.5)).toBe(0);
  });
});
