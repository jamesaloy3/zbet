import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getCurrentUserId } from "@/lib/session";
import { formatMoney, formatPercent, formatDate, titleCaseWords } from "@/lib/format";
import { BADGES } from "@/lib/badges";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const userId = getCurrentUserId();
  const user = userId ? await prisma.user.findUnique({ where: { id: userId } }) : null;

  if (!user) {
    return (
      <div className="card mx-auto max-w-lg p-10 text-center">
        <h1 className="text-2xl font-bold">No profile yet</h1>
        <p className="mt-2 text-ink-600">
          Play a round and we&apos;ll create a guest profile for you automatically — your scores and
          accuracy will be saved here.
        </p>
        <Link href="/play" className="btn-primary mt-6">Start playing</Link>
      </div>
    );
  }

  const [predictions, marketSkills] = await Promise.all([
    prisma.prediction.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 25,
      include: { property: { select: { id: true, address: true, city: true, state: true, lastSalePrice: true } } },
    }),
    prisma.userMarketSkill.findMany({
      where: { userId: user.id },
      orderBy: [{ weightedAccuracyScore: "desc" }],
    }),
  ]);

  const earnedBadges = safeParse(user.badges);
  const nextLevelAt = 250 * user.level * (user.level + 1);

  return (
    <div className="space-y-6">
      <div className="card p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-extrabold">{user.displayName}</h1>
              {user.isGuest && <span className="chip">Guest</span>}
            </div>
            {user.location && <p className="text-sm text-ink-500">{user.location}</p>}
          </div>
          <div className="text-right">
            <p className="stat-label">Level</p>
            <p className="text-3xl font-extrabold text-brand-700">{user.level}</p>
          </div>
        </div>

        <div className="mt-4">
          <div className="flex justify-between text-xs text-ink-500">
            <span>{user.totalScore.toLocaleString()} pts</span>
            <span>next level at {nextLevelAt.toLocaleString()}</span>
          </div>
          <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-ink-100">
            <div
              className="h-full rounded-full bg-brand-500"
              style={{ width: `${Math.min(100, (user.totalScore / nextLevelAt) * 100)}%` }}
            />
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <StatBlock label="Predictions" value={user.totalPredictions.toLocaleString()} />
          <StatBlock label="Accuracy score" value={Math.round(user.weightedAccuracyScore).toString()} />
          <StatBlock label="Avg error" value={formatPercent(user.averagePercentageError)} />
          <StatBlock label="Best streak" value={`${user.bestStreak}`} />
        </div>
      </div>

      {/* Badges */}
      <div className="card p-6">
        <h2 className="text-lg font-bold">Badges</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {BADGES.map((b) => {
            const has = earnedBadges.includes(b.id);
            return (
              <span
                key={b.id}
                title={b.description}
                className={`chip ${has ? "bg-brand-100 text-brand-800" : "bg-ink-100 text-ink-400 opacity-60"}`}
              >
                <span>{b.emoji}</span> {b.label}
              </span>
            );
          })}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Best markets */}
        <div className="card p-6">
          <h2 className="text-lg font-bold">Your markets</h2>
          {marketSkills.length === 0 ? (
            <p className="mt-2 text-sm text-ink-500">Play in a market to build local skill.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {marketSkills.map((m) => (
                <li key={m.id} className="flex items-center justify-between rounded-lg border border-ink-100 px-3 py-2 text-sm">
                  <div>
                    <p className="font-semibold">{m.marketIdentifier}</p>
                    <p className="text-xs text-ink-400">
                      {m.numberOfPredictions} guesses · {formatPercent(m.averagePercentageError)} avg error
                      {m.rankInMarket ? ` · rank #${m.rankInMarket}` : ""}
                    </p>
                  </div>
                  <span className="font-bold text-brand-700">{Math.round(m.weightedAccuracyScore)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Badge legend / stats */}
        <div className="card p-6">
          <h2 className="text-lg font-bold">Accuracy breakdown</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <Row label="Scored predictions" value={user.scoredPredictions.toLocaleString()} />
            <Row label="Median % error" value={formatPercent(user.medianPercentageError)} />
            <Row label="Avg absolute error" value={formatMoney(user.averageAbsoluteError)} />
            <Row label="Current streak" value={`${user.currentStreak}`} />
            <Row label="Earned badges" value={`${earnedBadges.length} / ${BADGES.length}`} />
          </dl>
        </div>
      </div>

      {/* History */}
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between p-4">
          <h2 className="text-lg font-bold">Recent predictions</h2>
          <Link href="/play" className="text-sm font-semibold text-brand-600 hover:underline">Play more →</Link>
        </div>
        {predictions.length === 0 ? (
          <p className="px-4 pb-6 text-sm text-ink-500">No predictions yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-ink-50 text-left text-xs uppercase tracking-wide text-ink-500">
              <tr>
                <th className="px-4 py-2">Property</th>
                <th className="px-4 py-2 text-right">Guess</th>
                <th className="hidden px-4 py-2 text-right sm:table-cell">Actual</th>
                <th className="px-4 py-2 text-right">Error</th>
                <th className="px-4 py-2 text-right">Points</th>
              </tr>
            </thead>
            <tbody>
              {predictions.map((p) => (
                <tr key={p.id} className="border-t border-ink-100">
                  <td className="px-4 py-2">
                    <Link href={`/property/${p.property.id}`} className="font-semibold hover:text-brand-700">
                      {p.property.city}, {p.property.state}
                    </Link>
                    <p className="text-xs text-ink-400">{formatDate(p.createdAt)}</p>
                  </td>
                  <td className="px-4 py-2 text-right">{formatMoney(p.predictedPrice, { compact: true })}</td>
                  <td className="hidden px-4 py-2 text-right sm:table-cell">
                    {p.actualPriceAtScoringTime ? formatMoney(p.actualPriceAtScoringTime, { compact: true }) : "—"}
                  </td>
                  <td className="px-4 py-2 text-right">{p.percentageError != null ? formatPercent(p.percentageError) : "—"}</td>
                  <td className="px-4 py-2 text-right font-bold text-brand-700">{p.score != null ? `+${p.score}` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function StatBlock({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-ink-50 p-3 text-center">
      <p className="stat-value text-brand-700">{value}</p>
      <p className="stat-label">{label}</p>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between border-b border-ink-100 pb-1">
      <dt className="text-ink-500">{label}</dt>
      <dd className="font-semibold text-ink-900">{value}</dd>
    </div>
  );
}

function safeParse(json: string): string[] {
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
