import { describe, it, expect } from "vitest";
import { generateRange, spreadFromSkill, niceStep } from "@/lib/algorithms/range";

describe("spreadFromSkill", () => {
  it("maps skill 0 to widest and 100 to tightest", () => {
    expect(spreadFromSkill(0)).toBeCloseTo(0.5);
    expect(spreadFromSkill(100)).toBeCloseTo(0.1);
    expect(spreadFromSkill(50)).toBeCloseTo(0.3);
  });
});

describe("niceStep", () => {
  it("rounds to friendly increments", () => {
    expect(niceStep(9000)).toBe(10000);
    expect(niceStep(1500)).toBe(2000);
    expect(niceStep(2100)).toBe(2500);
  });
});

describe("generateRange", () => {
  it("gives new users the widest (~±50%) range", () => {
    const r = generateRange({ baselineEstimate: 500_000, totalPredictions: 0 });
    // Range brackets the baseline and is roughly ±50%.
    expect(r.min).toBeLessThan(500_000);
    expect(r.max).toBeGreaterThan(500_000);
    expect(r.spread).toBeGreaterThan(0.4);
    expect(r.options.length).toBeGreaterThan(3);
  });

  it("tightens the range for experienced, accurate users", () => {
    const novice = generateRange({ baselineEstimate: 500_000, totalPredictions: 0 });
    const expert = generateRange({
      baselineEstimate: 500_000,
      globalSkill: 95,
      totalPredictions: 40,
      baselineConfidence: 0.9,
    });
    expect(expert.spread).toBeLessThan(novice.spread);
  });

  it("widens when baseline confidence is low", () => {
    const confident = generateRange({
      baselineEstimate: 500_000,
      globalSkill: 90,
      totalPredictions: 40,
      baselineConfidence: 1,
    });
    const shaky = generateRange({
      baselineEstimate: 500_000,
      globalSkill: 90,
      totalPredictions: 40,
      baselineConfidence: 0,
    });
    expect(shaky.spread).toBeGreaterThan(confident.spread);
  });

  it("produces ascending options within [min, max]", () => {
    const r = generateRange({ baselineEstimate: 420_000, totalPredictions: 10, globalSkill: 50 });
    expect(r.options[0]).toBe(r.min);
    for (let i = 1; i < r.options.length; i++) {
      expect(r.options[i]).toBeGreaterThan(r.options[i - 1]);
    }
    expect(r.options[r.options.length - 1]).toBeLessThanOrEqual(r.max);
  });
});
