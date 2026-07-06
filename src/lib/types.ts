import type { GameMode } from "./modes";

export interface PlayFacts {
  propertyType: string | null;
  bedroomCount: number | null;
  bathroomCount: number | null;
  squareFootage: number | null;
  lotSize: number | null;
  yearBuilt: number | null;
}

export interface PlayProperty {
  id: string;
  city: string | null;
  state: string | null;
  zip: string | null;
  county: string | null;
  market: string;
  streetViewUrl: string;
  facts: PlayFacts | null;
}

export interface PlayPayload {
  property: PlayProperty;
  baselineEstimate: number;
  baselineSource: string;
  range: { min: number; max: number; step: number; options: number[]; spread: number };
  mode: { id: GameMode; label: string; showFacts: boolean };
  market: string;
  remainingUnplayed: number;
  totalInPool: number;
}

export interface PredictResponse {
  predictionId: string;
  scored: boolean;
  reveal: {
    address: string;
    city: string | null;
    state: string | null;
    zip: string | null;
    lastSaleDate: string | null;
    lastSalePrice: number | null;
    assessedValue: number | null;
    propertyType: string | null;
    bedroomCount: number | null;
    bathroomCount: number | null;
    squareFootage: number | null;
    yearBuilt: number | null;
  };
  prediction: {
    predictedPrice: number;
    absoluteError: number | null;
    percentageError: number | null;
    score: number | null;
    band: string | null;
    breakdown: {
      baseScore: number;
      tightRangeBonus: number;
      difficultyBonus: number;
      beatCrowdBonus: number;
    } | null;
    beatCrowd: boolean | null;
  };
  baselineEstimate: number;
  crowd: {
    weightedAverage: number | null;
    median: number | null;
    simpleAverage: number | null;
    numberOfPredictions: number;
    confidenceScore: number | null;
  };
  user: {
    id: string;
    displayName: string;
    totalScore: number;
    totalPredictions: number;
    weightedAccuracyScore: number;
    level: number;
    currentStreak: number;
    bestStreak: number;
  } | null;
  newBadges: { id: string; label: string; description: string; emoji: string }[];
  percentile: number | null;
}
