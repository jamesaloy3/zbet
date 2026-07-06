import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

// Minimum scored predictions required to appear on accuracy-based boards.
const MIN_PREDICTIONS_FOR_ACCURACY = 5;

type BoardType = "global" | "accuracy" | "volume" | "market";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const type = (searchParams.get("type") ?? "global") as BoardType;
  const market = searchParams.get("market");
  const limit = Math.min(Number(searchParams.get("limit") ?? 25), 100);

  if (type === "market") {
    return marketBoard(market, limit);
  }

  let orderBy: Record<string, "asc" | "desc">[];
  let where: Record<string, unknown> = {};

  switch (type) {
    case "accuracy":
      where = { scoredPredictions: { gte: MIN_PREDICTIONS_FOR_ACCURACY } };
      orderBy = [{ weightedAccuracyScore: "desc" }, { totalScore: "desc" }];
      break;
    case "volume":
      where = { totalPredictions: { gt: 0 } };
      orderBy = [{ totalPredictions: "desc" }, { totalScore: "desc" }];
      break;
    case "global":
    default:
      where = { totalPredictions: { gt: 0 } };
      orderBy = [{ totalScore: "desc" }, { weightedAccuracyScore: "desc" }];
      break;
  }

  const users = await prisma.user.findMany({
    where,
    orderBy,
    take: limit,
    select: {
      id: true,
      displayName: true,
      location: true,
      totalScore: true,
      totalPredictions: true,
      scoredPredictions: true,
      weightedAccuracyScore: true,
      averagePercentageError: true,
      level: true,
      currentStreak: true,
      bestStreak: true,
    },
  });

  return NextResponse.json({
    type,
    minPredictions: type === "accuracy" ? MIN_PREDICTIONS_FOR_ACCURACY : 0,
    entries: users.map((u, i) => ({ rank: i + 1, ...u })),
  });
}

async function marketBoard(market: string | null, limit: number) {
  if (!market) {
    // Return the list of available markets with participant counts.
    const grouped = await prisma.userMarketSkill.groupBy({
      by: ["marketIdentifier"],
      _count: { _all: true },
      _sum: { numberOfPredictions: true },
    });
    const markets = grouped
      .map((g) => ({
        market: g.marketIdentifier,
        pricers: g._count._all,
        predictions: g._sum.numberOfPredictions ?? 0,
      }))
      .sort((a, b) => b.predictions - a.predictions);
    return NextResponse.json({ type: "market", markets });
  }

  const skills = await prisma.userMarketSkill.findMany({
    where: { marketIdentifier: market, numberOfPredictions: { gte: 3 } },
    orderBy: [{ weightedAccuracyScore: "desc" }, { numberOfPredictions: "desc" }],
    take: limit,
    include: { user: { select: { displayName: true, location: true, level: true } } },
  });

  return NextResponse.json({
    type: "market",
    market,
    entries: skills.map((s, i) => ({
      rank: s.rankInMarket ?? i + 1,
      displayName: s.user.displayName,
      location: s.user.location,
      level: s.user.level,
      numberOfPredictions: s.numberOfPredictions,
      weightedAccuracyScore: s.weightedAccuracyScore,
      averagePercentageError: s.averagePercentageError,
    })),
  });
}
