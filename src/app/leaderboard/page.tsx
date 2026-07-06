import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatPercent } from "@/lib/format";

export const dynamic = "force-dynamic";

const MIN_PREDICTIONS_FOR_ACCURACY = 5;

const TABS = [
  { key: "global", label: "Global (points)" },
  { key: "accuracy", label: "Accuracy" },
  { key: "volume", label: "Volume" },
  { key: "market", label: "Best local pricers" },
];

export default async function LeaderboardPage({
  searchParams,
}: {
  searchParams: { type?: string; market?: string };
}) {
  const type = searchParams.type ?? "global";
  const market = searchParams.market ?? null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">Leaderboard</h1>
        <p className="mt-1 text-ink-600">Who is best at pricing the block?</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/leaderboard?type=${t.key}`}
            className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
              type === t.key ? "bg-brand-600 text-white" : "bg-white text-ink-700 hover:bg-ink-100 border border-ink-200"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </div>

      {type === "market" ? (
        <MarketBoard market={market} />
      ) : (
        <GlobalBoard type={type} />
      )}
    </div>
  );
}

async function GlobalBoard({ type }: { type: string }) {
  let where: Record<string, unknown> = { totalPredictions: { gt: 0 } };
  let orderBy: Record<string, "asc" | "desc">[] = [{ totalScore: "desc" }];

  if (type === "accuracy") {
    where = { scoredPredictions: { gte: MIN_PREDICTIONS_FOR_ACCURACY } };
    orderBy = [{ weightedAccuracyScore: "desc" }, { totalScore: "desc" }];
  } else if (type === "volume") {
    orderBy = [{ totalPredictions: "desc" }];
  } else {
    orderBy = [{ totalScore: "desc" }, { weightedAccuracyScore: "desc" }];
  }

  const users = await prisma.user.findMany({ where, orderBy, take: 50 });

  if (users.length === 0) {
    return <EmptyState note={type === "accuracy" ? `Needs ${MIN_PREDICTIONS_FOR_ACCURACY}+ scored guesses.` : undefined} />;
  }

  return (
    <div className="card overflow-hidden">
      {type === "accuracy" && (
        <p className="border-b border-ink-100 bg-ink-50 px-4 py-2 text-xs text-ink-500">
          Minimum {MIN_PREDICTIONS_FOR_ACCURACY} scored predictions to qualify.
        </p>
      )}
      <table className="w-full text-sm">
        <thead className="bg-ink-50 text-left text-xs uppercase tracking-wide text-ink-500">
          <tr>
            <th className="px-4 py-2">#</th>
            <th className="px-4 py-2">Pricer</th>
            <th className="px-4 py-2 text-right">Score</th>
            <th className="px-4 py-2 text-right">Accuracy</th>
            <th className="hidden px-4 py-2 text-right sm:table-cell">Avg error</th>
            <th className="hidden px-4 py-2 text-right sm:table-cell">Guesses</th>
          </tr>
        </thead>
        <tbody>
          {users.map((u, i) => (
            <tr key={u.id} className="border-t border-ink-100">
              <td className="px-4 py-2 font-bold text-ink-500">{i + 1}</td>
              <td className="px-4 py-2">
                <p className="font-semibold">{u.displayName}</p>
                {u.location && <p className="text-xs text-ink-400">{u.location}</p>}
              </td>
              <td className="px-4 py-2 text-right font-bold text-brand-700">{u.totalScore.toLocaleString()}</td>
              <td className="px-4 py-2 text-right">{Math.round(u.weightedAccuracyScore)}</td>
              <td className="hidden px-4 py-2 text-right sm:table-cell">{formatPercent(u.averagePercentageError)}</td>
              <td className="hidden px-4 py-2 text-right sm:table-cell">{u.totalPredictions}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

async function MarketBoard({ market }: { market: string | null }) {
  if (!market) {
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

    if (markets.length === 0) return <EmptyState />;

    return (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {markets.map((m) => (
          <Link
            key={m.market}
            href={`/leaderboard?type=market&market=${encodeURIComponent(m.market)}`}
            className="card p-4 transition hover:border-brand-300"
          >
            <p className="font-bold">{m.market}</p>
            <p className="mt-1 text-sm text-ink-500">{m.pricers} pricers · {m.predictions} predictions</p>
          </Link>
        ))}
      </div>
    );
  }

  const skills = await prisma.userMarketSkill.findMany({
    where: { marketIdentifier: market, numberOfPredictions: { gte: 3 } },
    orderBy: [{ weightedAccuracyScore: "desc" }, { numberOfPredictions: "desc" }],
    take: 50,
    include: { user: true },
  });

  return (
    <div className="space-y-3">
      <Link href="/leaderboard?type=market" className="text-sm font-semibold text-brand-600 hover:underline">
        ← All markets
      </Link>
      <h2 className="text-xl font-bold">{market}</h2>
      {skills.length === 0 ? (
        <EmptyState note="Needs 3+ scored guesses in this market." />
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-ink-50 text-left text-xs uppercase tracking-wide text-ink-500">
              <tr>
                <th className="px-4 py-2">#</th>
                <th className="px-4 py-2">Pricer</th>
                <th className="px-4 py-2 text-right">Accuracy</th>
                <th className="px-4 py-2 text-right">Avg error</th>
                <th className="px-4 py-2 text-right">Guesses</th>
              </tr>
            </thead>
            <tbody>
              {skills.map((s, i) => (
                <tr key={s.id} className="border-t border-ink-100">
                  <td className="px-4 py-2 font-bold text-ink-500">{s.rankInMarket ?? i + 1}</td>
                  <td className="px-4 py-2 font-semibold">{s.user.displayName}</td>
                  <td className="px-4 py-2 text-right">{Math.round(s.weightedAccuracyScore)}</td>
                  <td className="px-4 py-2 text-right">{formatPercent(s.averagePercentageError)}</td>
                  <td className="px-4 py-2 text-right">{s.numberOfPredictions}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function EmptyState({ note }: { note?: string }) {
  return (
    <div className="card p-10 text-center">
      <p className="font-semibold text-ink-700">No rankings yet</p>
      <p className="mt-1 text-sm text-ink-500">{note ?? "Play some rounds to get on the board."}</p>
      <Link href="/play" className="btn-primary mt-4">Start playing</Link>
    </div>
  );
}
