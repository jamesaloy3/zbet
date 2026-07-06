import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { serializePropertyReveal } from "@/lib/serializers";
import { streetViewImageUrl } from "@/lib/streetview";
import { marketKey } from "@/lib/market";

export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const property = await prisma.property.findUnique({
    where: { id: params.id },
    include: { aggregate: true },
  });
  if (!property) {
    return NextResponse.json({ error: "Property not found." }, { status: 404 });
  }

  const predictions = await prisma.prediction.findMany({
    where: { propertyId: property.id },
    orderBy: { createdAt: "desc" },
    take: 20,
    include: { user: { select: { displayName: true, weightedAccuracyScore: true } } },
  });

  const distribution = property.aggregate?.predictionDistribution
    ? safeParse(property.aggregate.predictionDistribution)
    : [];

  return NextResponse.json({
    property: {
      ...serializePropertyReveal(property),
      market: marketKey(property),
      streetViewUrl: streetViewImageUrl({
        latitude: property.latitude,
        longitude: property.longitude,
        address: property.address,
      }),
    },
    aggregate: property.aggregate
      ? {
          simpleAverage: property.aggregate.simpleAveragePrediction,
          median: property.aggregate.medianPrediction,
          weightedAverage: property.aggregate.weightedAveragePrediction,
          bestPredictorEstimate: property.aggregate.bestPredictorEstimate,
          numberOfPredictions: property.aggregate.numberOfPredictions,
          averageUserSkill: property.aggregate.averageUserSkill,
          confidenceScore: property.aggregate.confidenceScore,
          distribution,
        }
      : null,
    recentPredictions: predictions.map((p) => ({
      displayName: p.user.displayName,
      predictedPrice: p.predictedPrice,
      score: p.score,
      percentageError: p.percentageError,
      createdAt: p.createdAt,
    })),
  });
}

function safeParse(json: string): unknown {
  try {
    return JSON.parse(json);
  } catch {
    return [];
  }
}
