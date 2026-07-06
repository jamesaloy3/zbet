/**
 * Service layer: bridges the pure algorithms with the database. These functions
 * recompute denormalized stats after predictions change. They are written to be
 * idempotent (recompute from source rows) so they can be safely re-run.
 */

import { prisma } from "./prisma";
import { computeUserStats, computeMarketSkill } from "./algorithms/stats";
import { predictionWeight } from "./algorithms/weighting";
import { aggregatePredictions, type WeightedPrediction } from "./algorithms/aggregate";
import { marketKey } from "./market";

/** Recompute a user's global stats from their scored predictions. */
export async function recomputeUserStats(userId: string) {
  const predictions = await prisma.prediction.findMany({
    where: { userId },
    select: { percentageError: true, absoluteError: true, score: true },
  });

  const percentageErrors: number[] = [];
  const absoluteErrors: number[] = [];
  let totalScore = 0;
  for (const p of predictions) {
    if (p.percentageError != null) percentageErrors.push(p.percentageError);
    if (p.absoluteError != null) absoluteErrors.push(p.absoluteError);
    if (p.score != null) totalScore += p.score;
  }

  const stats = computeUserStats({
    percentageErrors,
    absoluteErrors,
    totalScore,
    totalPredictions: predictions.length,
  });

  await prisma.user.update({
    where: { id: userId },
    data: {
      totalPredictions: stats.totalPredictions,
      scoredPredictions: stats.scoredPredictions,
      averageAbsoluteError: stats.averageAbsoluteError,
      averagePercentageError: stats.averagePercentageError,
      medianPercentageError: stats.medianPercentageError,
      weightedAccuracyScore: stats.weightedAccuracyScore,
      totalScore: stats.totalScore,
      level: stats.level,
    },
  });

  return stats;
}

/** Recompute a user's skill within a single market. */
export async function recomputeUserMarketSkill(userId: string, market: string) {
  const predictions = await prisma.prediction.findMany({
    where: { userId, marketIdentifier: market, percentageError: { not: null } },
    select: { percentageError: true },
  });
  const percentageErrors = predictions
    .map((p) => p.percentageError)
    .filter((v): v is number => v != null);

  const skill = computeMarketSkill({ percentageErrors });

  await prisma.userMarketSkill.upsert({
    where: { userId_marketIdentifier: { userId, marketIdentifier: market } },
    create: {
      userId,
      marketIdentifier: market,
      numberOfPredictions: skill.numberOfPredictions,
      averagePercentageError: skill.averagePercentageError,
      weightedAccuracyScore: skill.weightedAccuracyScore,
    },
    update: {
      numberOfPredictions: skill.numberOfPredictions,
      averagePercentageError: skill.averagePercentageError,
      weightedAccuracyScore: skill.weightedAccuracyScore,
    },
  });

  return skill;
}

/**
 * Recompute the crowd aggregate for a property. Uses one prediction per user
 * (the most recent) so repeat plays don't let a single user distort the crowd.
 */
export async function recomputePropertyAggregate(propertyId: string) {
  const property = await prisma.property.findUnique({ where: { id: propertyId } });
  if (!property) return null;
  const market = marketKey(property);

  const predictions = await prisma.prediction.findMany({
    where: { propertyId },
    orderBy: { createdAt: "desc" },
    include: {
      user: { select: { id: true, weightedAccuracyScore: true, totalPredictions: true } },
    },
  });

  // Keep only the latest prediction per user.
  const latestByUser = new Map<string, (typeof predictions)[number]>();
  for (const p of predictions) {
    if (!latestByUser.has(p.userId)) latestByUser.set(p.userId, p);
  }

  // Preload local market skills for the involved users.
  const userIds = Array.from(latestByUser.keys());
  const localSkills = await prisma.userMarketSkill.findMany({
    where: { userId: { in: userIds }, marketIdentifier: market },
  });
  const localSkillMap = new Map(localSkills.map((s) => [s.userId, s]));

  const now = Date.now();
  const weighted: WeightedPrediction[] = [];
  for (const p of latestByUser.values()) {
    const ageDays = (now - new Date(p.createdAt).getTime()) / (1000 * 60 * 60 * 24);
    const local = localSkillMap.get(p.userId);
    const weight = predictionWeight({
      globalSkill: p.user.weightedAccuracyScore,
      localSkill: local?.weightedAccuracyScore ?? null,
      totalPredictions: p.user.totalPredictions,
      localPredictions: local?.numberOfPredictions ?? 0,
      ageDays,
    });
    weighted.push({ value: p.predictedPrice, weight, skill: p.user.weightedAccuracyScore });
  }

  const agg = aggregatePredictions(weighted);

  await prisma.propertyAggregate.upsert({
    where: { propertyId },
    create: {
      propertyId,
      simpleAveragePrediction: agg.simpleAverage,
      medianPrediction: agg.median,
      weightedAveragePrediction: agg.weightedAverage,
      numberOfPredictions: agg.numberOfPredictions,
      averageUserSkill: agg.averageUserSkill,
      confidenceScore: agg.confidenceScore,
      predictionDistribution: JSON.stringify(agg.distribution),
      bestPredictorEstimate: agg.bestPredictorEstimate,
    },
    update: {
      simpleAveragePrediction: agg.simpleAverage,
      medianPrediction: agg.median,
      weightedAveragePrediction: agg.weightedAverage,
      numberOfPredictions: agg.numberOfPredictions,
      averageUserSkill: agg.averageUserSkill,
      confidenceScore: agg.confidenceScore,
      predictionDistribution: JSON.stringify(agg.distribution),
      bestPredictorEstimate: agg.bestPredictorEstimate,
    },
  });

  return agg;
}

/** Recompute market ranks for a given market (small MVP-scale operation). */
export async function recomputeMarketRanks(market: string) {
  const skills = await prisma.userMarketSkill.findMany({
    where: { marketIdentifier: market },
    orderBy: [{ weightedAccuracyScore: "desc" }, { numberOfPredictions: "desc" }],
  });
  let rank = 1;
  for (const s of skills) {
    await prisma.userMarketSkill.update({
      where: { id: s.id },
      data: { rankInMarket: rank },
    });
    rank += 1;
  }
}
