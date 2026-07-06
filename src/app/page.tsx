import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatPercent } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [propertyCount, playerCount, predictionCount, topPlayers] = await Promise.all([
    prisma.property.count(),
    prisma.user.count({ where: { totalPredictions: { gt: 0 } } }),
    prisma.prediction.count(),
    prisma.user.findMany({
      where: { totalPredictions: { gt: 0 } },
      orderBy: [{ totalScore: "desc" }],
      take: 5,
      select: {
        id: true,
        displayName: true,
        totalScore: true,
        weightedAccuracyScore: true,
        averagePercentageError: true,
        totalPredictions: true,
      },
    }),
  ]);

  return (
    <div className="space-y-16">
      {/* Hero */}
      <section className="grid items-center gap-8 md:grid-cols-2">
        <div>
          <span className="chip mb-4 bg-brand-100 text-brand-800">GeoGuessr, but for home prices</span>
          <h1 className="text-4xl font-extrabold leading-tight tracking-tight md:text-5xl">
            Guess the price. <span className="text-brand-600">Price the block.</span>
          </h1>
          <p className="mt-4 max-w-xl text-lg text-ink-600">
            You know that itch when you scroll Zillow and try to guess the price before you see it?
            StreetPricer turns it into a game. See a home on Street View, guess its value, and get
            scored instantly. The best pricers shape a crowd-sourced pricing signal for every block.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/play" className="btn-primary px-6 py-3 text-base">
              Start playing — it&apos;s free
            </Link>
            <Link href="/leaderboard" className="btn-secondary px-6 py-3 text-base">
              See the leaderboard
            </Link>
          </div>
          <div className="mt-8 flex gap-8">
            <Stat label="Properties" value={propertyCount.toLocaleString()} />
            <Stat label="Players" value={playerCount.toLocaleString()} />
            <Stat label="Predictions" value={predictionCount.toLocaleString()} />
          </div>
        </div>

        <div className="card overflow-hidden">
          <div className="aspect-[4/3] w-full bg-gradient-to-br from-brand-100 to-ink-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/api/streetview-placeholder?seed=hero&w=800&h=600"
              alt="Sample Street View property"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="flex items-center justify-between p-4">
            <div>
              <p className="stat-label">What&apos;s this home worth?</p>
              <p className="text-lg font-bold">Pick from a smart price range →</p>
            </div>
            <Link href="/play" className="btn-primary">Guess</Link>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section>
        <h2 className="text-2xl font-bold">How it works</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          <HowCard n={1} title="See a home" body="A residential property loads from Google Street View with a few public-record facts — no address, no price leaks." />
          <HowCard n={2} title="Guess the price" body="Choose from a price range that adapts to your skill. New players get wide ranges; sharp pricers get tighter ones." />
          <HowCard n={3} title="Get scored" body="Instantly see the real sale price, your accuracy, points earned, and whether you beat the crowd." />
        </div>
      </section>

      {/* Leaderboard preview + mission */}
      <section className="grid gap-8 md:grid-cols-2">
        <div className="card p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold">Top pricers</h2>
            <Link href="/leaderboard" className="text-sm font-semibold text-brand-600 hover:underline">
              View all →
            </Link>
          </div>
          <ol className="mt-4 space-y-2">
            {topPlayers.length === 0 && (
              <li className="text-sm text-ink-500">No players yet — be the first!</li>
            )}
            {topPlayers.map((p, i) => (
              <li key={p.id} className="flex items-center justify-between rounded-xl border border-ink-100 px-3 py-2">
                <div className="flex items-center gap-3">
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-ink-100 text-sm font-bold">{i + 1}</span>
                  <div>
                    <p className="font-semibold">{p.displayName}</p>
                    <p className="text-xs text-ink-500">
                      {p.totalPredictions} guesses · {formatPercent(p.averagePercentageError)} avg error
                    </p>
                  </div>
                </div>
                <span className="font-bold text-brand-700">{p.totalScore.toLocaleString()} pts</span>
              </li>
            ))}
          </ol>
        </div>

        <div className="card bg-ink-900 p-6 text-white">
          <h2 className="text-xl font-bold">Our mission</h2>
          <p className="mt-3 text-ink-100">
            Home pricing is dominated by a handful of gatekeepers. StreetPricer is building a
            grassroots, human-powered pricing intelligence layer — using only public records and
            Street View — where anyone can contribute a pricing signal just by playing.
          </p>
          <ul className="mt-4 space-y-2 text-sm text-ink-200">
            <li>• Weighted crowd estimates that trust proven local pricers.</li>
            <li>• Transparent scoring based on real sale prices.</li>
            <li>• No MLS, no listing scraping, no owner personal data.</li>
          </ul>
          <p className="mt-4 text-xs text-ink-400">
            Predictions are &ldquo;crowd estimates&rdquo; and &ldquo;pricing signals,&rdquo; not appraisals or broker price opinions.
          </p>
        </div>
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="stat-value">{value}</p>
      <p className="stat-label">{label}</p>
    </div>
  );
}

function HowCard({ n, title, body }: { n: number; title: string; body: string }) {
  return (
    <div className="card p-6">
      <span className="grid h-9 w-9 place-items-center rounded-full bg-brand-100 font-bold text-brand-700">{n}</span>
      <h3 className="mt-3 text-lg font-bold">{title}</h3>
      <p className="mt-1 text-sm text-ink-600">{body}</p>
    </div>
  );
}
