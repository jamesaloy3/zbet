/**
 * Seed script.
 *
 * 1. Inserts the development properties.
 * 2. Creates a few demo users with different skill profiles.
 * 3. Simulates gameplay: each user predicts on scored properties with a noise
 *    level tied to their skill, using the real range + scoring algorithms.
 * 4. Recomputes user stats, market skills, market ranks, and property
 *    aggregates so leaderboards and crowd estimates are populated on first run.
 *
 * Run: npm run db:seed   (or npm run db:reset to wipe first)
 */

import { PrismaClient } from "@prisma/client";
import { SEED_PROPERTIES } from "./seed-data";
import { estimateBaseline } from "../src/lib/algorithms/baseline";
import { generateRange } from "../src/lib/algorithms/range";
import { computeScore } from "../src/lib/algorithms/scoring";
import { marketKey } from "../src/lib/market";
import {
  recomputeUserStats,
  recomputeUserMarketSkill,
  recomputePropertyAggregate,
  recomputeMarketRanks,
} from "../src/lib/services";

const prisma = new PrismaClient();

interface DemoUser {
  name: string;
  location: string;
  /** Typical fractional error this user makes (lower == better pricer). */
  noise: number;
  /** Fraction of scored properties they play. */
  coverage: number;
}

const DEMO_USERS: DemoUser[] = [
  { name: "Appraiser Ava", location: "Austin, TX", noise: 0.03, coverage: 0.95 },
  { name: "Comp King Carl", location: "Denver, CO", noise: 0.05, coverage: 0.85 },
  { name: "Median Maria", location: "Phoenix, AZ", noise: 0.08, coverage: 0.8 },
  { name: "Rookie Rick", location: "Columbus, OH", noise: 0.18, coverage: 0.7 },
  { name: "Wild Guess Wade", location: "Raleigh, NC", noise: 0.28, coverage: 0.6 },
  { name: "Steady Sam", location: "Denver, CO", noise: 0.1, coverage: 0.9 },
];

// Deterministic PRNG so seeds are reproducible.
function makeRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

async function main() {
  console.log("Seeding properties...");
  const propertyIds: string[] = [];
  for (const p of SEED_PROPERTIES) {
    const created = await prisma.property.create({
      data: {
        address: p.address,
        latitude: p.latitude,
        longitude: p.longitude,
        county: p.county,
        city: p.city,
        state: p.state,
        zip: p.zip,
        propertyType: p.propertyType,
        bedroomCount: p.bedroomCount ?? null,
        bathroomCount: p.bathroomCount ?? null,
        squareFootage: p.squareFootage ?? null,
        lotSize: p.lotSize ?? null,
        yearBuilt: p.yearBuilt ?? null,
        lastSaleDate: p.lastSaleDate ? new Date(p.lastSaleDate) : null,
        lastSalePrice: p.lastSalePrice ?? null,
        assessedValue: p.assessedValue ?? null,
        publicRecordSource: "seed",
      },
    });
    propertyIds.push(created.id);
  }
  console.log(`  ${propertyIds.length} properties inserted.`);

  console.log("Creating demo users + simulated gameplay...");
  const rng = makeRng(42);
  const scoredProps = await prisma.property.findMany({
    where: { lastSalePrice: { not: null } },
  });

  const involvedMarkets = new Set<string>();

  for (const du of DEMO_USERS) {
    const user = await prisma.user.create({
      data: { displayName: du.name, location: du.location, isGuest: false },
    });

    for (const prop of scoredProps) {
      if (rng() > du.coverage) continue;
      const actual = prop.lastSalePrice!;
      const market = marketKey(prop);
      involvedMarkets.add(market);

      const baseline = estimateBaseline({
        lastSalePrice: prop.lastSalePrice,
        lastSaleDate: prop.lastSaleDate,
        assessedValue: prop.assessedValue,
        squareFootage: prop.squareFootage,
      });

      // Range as a brand-new user would see it (seed is bootstrapping history).
      const range = generateRange({
        baselineEstimate: baseline.estimate,
        baselineConfidence: baseline.confidence,
        totalPredictions: 0,
      });

      // Guess = actual * (1 + noise), snapped to a range option.
      const signedNoise = (rng() * 2 - 1) * du.noise;
      let guess = Math.round(actual * (1 + signedNoise));
      guess = Math.max(range.min, Math.min(range.max, guess));
      const snapped = snapToOption(guess, range.options);

      const result = computeScore({
        predictedPrice: snapped,
        actualPrice: actual,
        rangeMin: range.min,
        rangeMax: range.max,
        baselineEstimate: baseline.estimate,
      });

      await prisma.prediction.create({
        data: {
          userId: user.id,
          propertyId: prop.id,
          predictedPrice: snapped,
          rangeMinShown: range.min,
          rangeMaxShown: range.max,
          rangeStep: range.step,
          baselineEstimate: baseline.estimate,
          actualPriceAtScoringTime: actual,
          absoluteError: result.absoluteError,
          percentageError: result.percentageError,
          score: result.score,
          beatCrowd: result.beatCrowd,
          marketIdentifier: market,
        },
      });
    }
  }

  console.log("Recomputing stats, market skills, aggregates, ranks...");
  const users = await prisma.user.findMany();
  for (const u of users) {
    await recomputeUserStats(u.id);
    const markets = await prisma.prediction.findMany({
      where: { userId: u.id },
      select: { marketIdentifier: true },
      distinct: ["marketIdentifier"],
    });
    for (const m of markets) {
      if (m.marketIdentifier) await recomputeUserMarketSkill(u.id, m.marketIdentifier);
    }
  }
  for (const market of involvedMarkets) {
    await recomputeMarketRanks(market);
  }
  for (const p of scoredProps) {
    await recomputePropertyAggregate(p.id);
  }

  console.log("Seed complete.");
}

function snapToOption(value: number, options: number[]): number {
  if (options.length === 0) return value;
  return options.reduce((best, o) =>
    Math.abs(o - value) < Math.abs(best - value) ? o : best,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
