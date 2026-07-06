import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getOrCreateUser } from "@/lib/session";
import { computeScore } from "@/lib/algorithms/scoring";
import { estimateBaseline } from "@/lib/algorithms/baseline";
import { marketKey } from "@/lib/market";
import {
  recomputeUserStats,
  recomputeUserMarketSkill,
  recomputePropertyAggregate,
  recomputeMarketRanks,
} from "@/lib/services";
import { evaluateBadges } from "@/lib/badges";
import { serializePropertyReveal } from "@/lib/serializers";

export const dynamic = "force-dynamic";

interface PredictBody {
  propertyId: string;
  predictedPrice: number;
  rangeMin: number;
  rangeMax: number;
  rangeStep: number;
  baselineEstimate?: number;
  confidence?: number;
  timeSpentMs?: number;
}

export async function POST(req: NextRequest) {
  const user = await getOrCreateUser();
  let body: PredictBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const { propertyId, predictedPrice, rangeMin, rangeMax, rangeStep } = body;
  if (!propertyId || typeof predictedPrice !== "number") {
    return NextResponse.json({ error: "propertyId and predictedPrice are required." }, { status: 400 });
  }

  const property = await prisma.property.findUnique({ where: { id: propertyId } });
  if (!property) {
    return NextResponse.json({ error: "Property not found." }, { status: 404 });
  }

  // Clamp the guess to the shown range so a tampered client can't cheat scoring.
  const clampedGuess = Math.max(rangeMin, Math.min(rangeMax, Math.round(predictedPrice)));
  const market = marketKey(property);

  // Recompute the baseline server-side (never trust the client for scoring).
  const baseline = estimateBaseline({
    lastSalePrice: property.lastSalePrice,
    lastSaleDate: property.lastSaleDate,
    assessedValue: property.assessedValue,
    squareFootage: property.squareFootage,
  });

  const scorable = property.lastSalePrice != null && property.lastSalePrice > 0;

  // Current crowd estimate BEFORE this prediction (to judge "beat the crowd").
  const priorAgg = await prisma.propertyAggregate.findUnique({ where: { propertyId } });
  const crowdEstimate = priorAgg?.weightedAveragePrediction ?? priorAgg?.medianPrediction ?? null;

  let scoreResult = null;
  if (scorable) {
    scoreResult = computeScore({
      predictedPrice: clampedGuess,
      actualPrice: property.lastSalePrice!,
      rangeMin,
      rangeMax,
      baselineEstimate: baseline.estimate,
      crowdEstimate,
    });
  }

  const prediction = await prisma.prediction.create({
    data: {
      userId: user.id,
      propertyId,
      predictedPrice: clampedGuess,
      rangeMinShown: rangeMin,
      rangeMaxShown: rangeMax,
      rangeStep,
      baselineEstimate: baseline.estimate,
      actualPriceAtScoringTime: scorable ? property.lastSalePrice : null,
      absoluteError: scoreResult?.absoluteError ?? null,
      percentageError: scoreResult?.percentageError ?? null,
      score: scoreResult?.score ?? null,
      beatCrowd: scoreResult?.beatCrowd ?? null,
      confidence: body.confidence ?? null,
      timeSpentMs: body.timeSpentMs ?? null,
      marketIdentifier: market,
    },
  });

  // Update streak based on this guess (good = pct error < 10%).
  const before = await prisma.user.findUnique({ where: { id: user.id } });
  let currentStreak = before?.currentStreak ?? 0;
  let bestStreak = before?.bestStreak ?? 0;
  if (scoreResult) {
    if (scoreResult.percentageError < 0.1) {
      currentStreak += 1;
      bestStreak = Math.max(bestStreak, currentStreak);
    } else {
      currentStreak = 0;
    }
  }
  await prisma.user.update({
    where: { id: user.id },
    data: { currentStreak, bestStreak },
  });

  // Recompute denormalized stats + aggregates.
  await recomputeUserStats(user.id);
  await recomputeUserMarketSkill(user.id, market);
  await recomputeMarketRanks(market);
  await recomputePropertyAggregate(propertyId);

  const updatedUser = await prisma.user.findUnique({ where: { id: user.id } });
  const updatedAgg = await prisma.propertyAggregate.findUnique({ where: { propertyId } });

  // Badges.
  let newlyEarned: { id: string; label: string; description: string; emoji: string }[] = [];
  if (updatedUser) {
    const current = safeParseArray(updatedUser.badges);
    const { badges, newlyEarned: earned } = evaluateBadges(current, {
      user: updatedUser,
      lastPercentageError: scoreResult?.percentageError,
      lastBeatCrowd: scoreResult?.beatCrowd,
    });
    if (earned.length > 0) {
      await prisma.user.update({ where: { id: user.id }, data: { badges: JSON.stringify(badges) } });
    }
    newlyEarned = earned.map((b) => ({ id: b.id, label: b.label, description: b.description, emoji: b.emoji }));
  }

  // Percentile among users with at least 1 scored prediction.
  const percentile = await computePercentile(updatedUser?.weightedAccuracyScore ?? 0);

  return NextResponse.json({
    predictionId: prediction.id,
    scored: scorable,
    reveal: serializePropertyReveal(property),
    prediction: {
      predictedPrice: clampedGuess,
      absoluteError: scoreResult?.absoluteError ?? null,
      percentageError: scoreResult?.percentageError ?? null,
      score: scoreResult?.score ?? null,
      band: scoreResult ? scoreResult.band : null,
      breakdown: scoreResult
        ? {
            baseScore: scoreResult.baseScore,
            tightRangeBonus: scoreResult.tightRangeBonus,
            difficultyBonus: scoreResult.difficultyBonus,
            beatCrowdBonus: scoreResult.beatCrowdBonus,
          }
        : null,
      beatCrowd: scoreResult?.beatCrowd ?? null,
    },
    baselineEstimate: baseline.estimate,
    crowd: {
      weightedAverage: updatedAgg?.weightedAveragePrediction ?? null,
      median: updatedAgg?.medianPrediction ?? null,
      simpleAverage: updatedAgg?.simpleAveragePrediction ?? null,
      numberOfPredictions: updatedAgg?.numberOfPredictions ?? 0,
      confidenceScore: updatedAgg?.confidenceScore ?? null,
    },
    user: updatedUser
      ? {
          id: updatedUser.id,
          displayName: updatedUser.displayName,
          totalScore: updatedUser.totalScore,
          totalPredictions: updatedUser.totalPredictions,
          weightedAccuracyScore: updatedUser.weightedAccuracyScore,
          level: updatedUser.level,
          currentStreak: updatedUser.currentStreak,
          bestStreak: updatedUser.bestStreak,
        }
      : null,
    newBadges: newlyEarned,
    percentile,
  });
}

async function computePercentile(score: number): Promise<number | null> {
  const total = await prisma.user.count({ where: { scoredPredictions: { gt: 0 } } });
  if (total <= 1) return null;
  const below = await prisma.user.count({
    where: { scoredPredictions: { gt: 0 }, weightedAccuracyScore: { lt: score } },
  });
  return Math.round((below / (total - 1)) * 100);
}

function safeParseArray(json: string): string[] {
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
