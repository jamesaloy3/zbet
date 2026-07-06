/**
 * Baseline price estimate.
 *
 * The baseline is the app's best cheap guess of a property's value from public
 * record fields ONLY. It is used to center the price range shown to the player
 * (so the game stays fair and the actual price is never leaked directly).
 *
 * Priority order (see spec "Example Baseline Estimate"):
 *   1. Last sale price, adjusted forward by an annual appreciation assumption.
 *   2. Assessed value, grossed up by an assessment ratio.
 *   3. Price-per-square-foot heuristic (by market if we had one; MVP uses a
 *      broad default) times square footage.
 *   4. Broad market default fallback.
 *
 * IMPROVE LATER: use per-market appreciation rates, per-zip $/sqft tables, and
 * a small hedonic regression instead of these constants.
 */

// Configurable assumptions. In a real system these would live in a config
// table keyed by market and be refreshed periodically.
export const ANNUAL_APPRECIATION = 0.05; // 5% / yr nationwide rough default
export const ASSESSMENT_RATIO = 0.85; // assessed value ~= 85% of market value
export const DEFAULT_PRICE_PER_SQFT = 220; // broad US-ish default
export const MARKET_DEFAULT_PRICE = 350_000; // last-resort fallback

export interface BaselineInput {
  lastSalePrice?: number | null;
  lastSaleDate?: Date | string | null;
  assessedValue?: number | null;
  squareFootage?: number | null;
  /** Optional per-market $/sqft override if the caller has one. */
  pricePerSqft?: number | null;
  now?: Date;
}

export type BaselineSource =
  | "last_sale_adjusted"
  | "assessed_value"
  | "price_per_sqft"
  | "market_default";

export interface BaselineResult {
  estimate: number;
  source: BaselineSource;
  /** 0..1 rough confidence in this baseline (drives range width). */
  confidence: number;
}

function yearsBetween(from: Date, to: Date): number {
  const ms = to.getTime() - from.getTime();
  return ms / (365.25 * 24 * 60 * 60 * 1000);
}

export function estimateBaseline(input: BaselineInput): BaselineResult {
  const now = input.now ?? new Date();

  if (input.lastSalePrice && input.lastSalePrice > 0) {
    let years = 0;
    if (input.lastSaleDate) {
      const d = new Date(input.lastSaleDate);
      if (!Number.isNaN(d.getTime())) years = Math.max(0, yearsBetween(d, now));
    }
    const grown = input.lastSalePrice * Math.pow(1 + ANNUAL_APPRECIATION, years);
    // Confidence decays as the sale recedes into the past.
    const confidence = clamp01(0.9 - years * 0.05);
    return {
      estimate: Math.round(grown),
      source: "last_sale_adjusted",
      confidence: Math.max(0.5, confidence),
    };
  }

  if (input.assessedValue && input.assessedValue > 0) {
    return {
      estimate: Math.round(input.assessedValue / ASSESSMENT_RATIO),
      source: "assessed_value",
      confidence: 0.6,
    };
  }

  if (input.squareFootage && input.squareFootage > 0) {
    const ppsf = input.pricePerSqft && input.pricePerSqft > 0 ? input.pricePerSqft : DEFAULT_PRICE_PER_SQFT;
    return {
      estimate: Math.round(input.squareFootage * ppsf),
      source: "price_per_sqft",
      confidence: 0.4,
    };
  }

  return {
    estimate: MARKET_DEFAULT_PRICE,
    source: "market_default",
    confidence: 0.2,
  };
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}
