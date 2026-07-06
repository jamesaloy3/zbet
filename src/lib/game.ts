import type { Property } from "@prisma/client";
import { prisma } from "./prisma";
import { estimateBaseline } from "./algorithms/baseline";
import { generateRange } from "./algorithms/range";
import { marketKey } from "./market";
import { serializePropertyForPlay } from "./serializers";
import { GAME_MODES, type GameMode } from "./modes";

/**
 * Build the full playable payload for a user + property: the public property
 * view, the baseline estimate, and the dynamically-generated price range that
 * adapts to the user's global and local skill.
 */
export async function buildPlayable(userId: string, property: Property, mode: GameMode) {
  const modeDef = GAME_MODES[mode];
  const market = marketKey(property);

  const user = await prisma.user.findUnique({ where: { id: userId } });
  const localSkill = await prisma.userMarketSkill.findUnique({
    where: { userId_marketIdentifier: { userId, marketIdentifier: market } },
  });

  const baseline = estimateBaseline({
    lastSalePrice: property.lastSalePrice,
    lastSaleDate: property.lastSaleDate,
    assessedValue: property.assessedValue,
    squareFootage: property.squareFootage,
  });

  const range = generateRange({
    baselineEstimate: baseline.estimate,
    baselineConfidence: baseline.confidence,
    globalSkill: user?.weightedAccuracyScore ?? 0,
    localSkill: localSkill?.weightedAccuracyScore ?? null,
    totalPredictions: user?.totalPredictions ?? 0,
    localPredictions: localSkill?.numberOfPredictions ?? 0,
  });

  return {
    property: serializePropertyForPlay(property, modeDef.showFacts),
    baselineEstimate: baseline.estimate,
    baselineSource: baseline.source,
    range: { min: range.min, max: range.max, step: range.step, options: range.options, spread: range.spread },
    mode: { id: modeDef.id, label: modeDef.label, showFacts: modeDef.showFacts },
    market,
  };
}
