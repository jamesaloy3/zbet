import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getOrCreateUser } from "@/lib/session";
import { buildPlayable } from "@/lib/game";
import { GAME_MODES, isGameMode, type GameMode } from "@/lib/modes";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const user = await getOrCreateUser();
  const { searchParams } = new URL(req.url);
  const modeParam = searchParams.get("mode");
  const mode: GameMode = isGameMode(modeParam) ? modeParam : "quick";
  const market = searchParams.get("market");
  const modeDef = GAME_MODES[mode];

  // Build the property filter for this mode.
  const where: Record<string, unknown> = {};
  if (modeDef.requiresSalePrice) where.lastSalePrice = { not: null };
  if (market) {
    // market can be "STATE/City" or a state code; do a loose match.
    const [statePart, cityPart] = market.split("/");
    if (cityPart) {
      where.state = statePart;
      where.city = cityPart.replace(/ County$/i, "");
    } else {
      where.state = statePart;
    }
  }

  // Prefer properties the user hasn't guessed yet.
  const played = await prisma.prediction.findMany({
    where: { userId: user.id },
    select: { propertyId: true },
  });
  const playedIds = played.map((p) => p.propertyId);

  const total = await prisma.property.count({ where });
  if (total === 0) {
    return NextResponse.json({ error: "No properties available for this mode/market." }, { status: 404 });
  }

  const unplayedWhere = playedIds.length
    ? { ...where, id: { notIn: playedIds } }
    : where;
  const unplayedCount = await prisma.property.count({ where: unplayedWhere });

  let property;
  if (unplayedCount > 0) {
    const skip = Math.floor(Math.random() * unplayedCount);
    [property] = await prisma.property.findMany({ where: unplayedWhere, skip, take: 1 });
  } else {
    // User has played everything; allow replay of a random property.
    const skip = Math.floor(Math.random() * total);
    [property] = await prisma.property.findMany({ where, skip, take: 1 });
  }

  if (!property) {
    return NextResponse.json({ error: "No property found." }, { status: 404 });
  }

  const payload = await buildPlayable(user.id, property, mode);
  return NextResponse.json({
    ...payload,
    remainingUnplayed: unplayedCount,
    totalInPool: total,
  });
}
