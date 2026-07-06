export type GameMode =
  | "quick"
  | "recently_sold"
  | "blind"
  | "public_records"
  | "local_expert";

export interface GameModeDef {
  id: GameMode;
  label: string;
  description: string;
  showFacts: boolean;
  requiresSalePrice: boolean;
  requiresMarket: boolean;
}

export const GAME_MODES: Record<GameMode, GameModeDef> = {
  quick: {
    id: "quick",
    label: "Quick Play",
    description: "A random property with public-record facts. Just start guessing.",
    showFacts: true,
    requiresSalePrice: false,
    requiresMarket: false,
  },
  recently_sold: {
    id: "recently_sold",
    label: "Recently Sold",
    description: "Only homes with a known sale price, so you get scored instantly.",
    showFacts: true,
    requiresSalePrice: true,
    requiresMarket: false,
  },
  blind: {
    id: "blind",
    label: "Blind Mode",
    description: "Street View only. No facts. Pure eye test.",
    showFacts: false,
    requiresSalePrice: false,
    requiresMarket: false,
  },
  public_records: {
    id: "public_records",
    label: "Public Records",
    description: "Street View plus the public-record facts we have.",
    showFacts: true,
    requiresSalePrice: false,
    requiresMarket: false,
  },
  local_expert: {
    id: "local_expert",
    label: "Local Expert",
    description: "Focus on a single market and climb its leaderboard.",
    showFacts: true,
    requiresSalePrice: false,
    requiresMarket: true,
  },
};

export function isGameMode(v: string | null | undefined): v is GameMode {
  return !!v && v in GAME_MODES;
}
