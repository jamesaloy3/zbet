import type { User } from "@prisma/client";

export interface BadgeDef {
  id: string;
  label: string;
  description: string;
  emoji: string;
  earned: (ctx: BadgeContext) => boolean;
}

export interface BadgeContext {
  user: User;
  lastPercentageError?: number | null;
  lastBeatCrowd?: boolean;
}

/**
 * Badge definitions. `earned` is evaluated after each scored prediction; newly
 * true badges not already stored are awarded. Keep these cheap + deterministic.
 */
export const BADGES: BadgeDef[] = [
  {
    id: "first_guess",
    label: "First Guess",
    description: "Made your first prediction.",
    emoji: "\uD83C\uDFE1",
    earned: (c) => c.user.totalPredictions >= 1,
  },
  {
    id: "sharpshooter",
    label: "Sharpshooter",
    description: "Nailed a guess within 2% of the sale price.",
    emoji: "\uD83C\uDFAF",
    earned: (c) => (c.lastPercentageError ?? 1) < 0.02,
  },
  {
    id: "crowd_beater",
    label: "Crowd Beater",
    description: "Beat the crowd estimate on a property.",
    emoji: "\uD83E\uDD47",
    earned: (c) => c.lastBeatCrowd === true,
  },
  {
    id: "dedicated",
    label: "Dedicated",
    description: "Made 10 predictions.",
    emoji: "\uD83D\uDD25",
    earned: (c) => c.user.totalPredictions >= 10,
  },
  {
    id: "veteran",
    label: "Veteran",
    description: "Made 50 predictions.",
    emoji: "\uD83C\uDF96\uFE0F",
    earned: (c) => c.user.totalPredictions >= 50,
  },
  {
    id: "on_fire",
    label: "On Fire",
    description: "Reached a 5-guess accuracy streak.",
    emoji: "\uD83D\uDE80",
    earned: (c) => c.user.bestStreak >= 5,
  },
  {
    id: "trusted_pricer",
    label: "Trusted Pricer",
    description: "Reached a weighted accuracy score of 80+.",
    emoji: "\u2B50",
    earned: (c) => c.user.weightedAccuracyScore >= 80,
  },
];

export function evaluateBadges(current: string[], ctx: BadgeContext): { badges: string[]; newlyEarned: BadgeDef[] } {
  const set = new Set(current);
  const newlyEarned: BadgeDef[] = [];
  for (const b of BADGES) {
    if (!set.has(b.id) && b.earned(ctx)) {
      set.add(b.id);
      newlyEarned.push(b);
    }
  }
  return { badges: Array.from(set), newlyEarned };
}

export function badgeById(id: string): BadgeDef | undefined {
  return BADGES.find((b) => b.id === id);
}
