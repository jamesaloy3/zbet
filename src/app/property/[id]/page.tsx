import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { streetViewImageUrl } from "@/lib/streetview";
import { marketKey } from "@/lib/market";
import { formatMoney, formatPercent, formatDate, formatNumber, titleCaseWords } from "@/lib/format";
import type { DistributionBucket } from "@/lib/algorithms/aggregate";

export const dynamic = "force-dynamic";

export default async function PropertyDetailPage({ params }: { params: { id: string } }) {
  const property = await prisma.property.findUnique({
    where: { id: params.id },
    include: { aggregate: true },
  });
  if (!property) notFound();

  const predictions = await prisma.prediction.findMany({
    where: { propertyId: property.id },
    orderBy: { createdAt: "desc" },
    take: 15,
    include: { user: { select: { displayName: true } } },
  });

  const agg = property.aggregate;
  const distribution: DistributionBucket[] = agg?.predictionDistribution
    ? safeParse(agg.predictionDistribution)
    : [];
  const maxCount = Math.max(1, ...distribution.map((d) => d.count));

  return (
    <div className="space-y-6">
      <Link href="/play" className="text-sm font-semibold text-brand-600 hover:underline">← Back to game</Link>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={streetViewImageUrl({ latitude: property.latitude, longitude: property.longitude, address: property.address })}
            alt={property.address}
            className="aspect-[4/3] w-full object-cover"
          />
          <div className="p-5">
            <h1 className="text-xl font-bold">{property.address}</h1>
            <p className="text-sm text-ink-500">{marketKey(property)}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {property.propertyType && <span className="chip">{titleCaseWords(property.propertyType)}</span>}
              {property.bedroomCount != null && <span className="chip">{property.bedroomCount} bd</span>}
              {property.bathroomCount != null && <span className="chip">{property.bathroomCount} ba</span>}
              {property.squareFootage != null && <span className="chip">{formatNumber(property.squareFootage)} sqft</span>}
              {property.lotSize != null && <span className="chip">{formatNumber(property.lotSize)} sqft lot</span>}
              {property.yearBuilt != null && <span className="chip">built {property.yearBuilt}</span>}
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <Fact label="Last sale price" value={formatMoney(property.lastSalePrice)} highlight />
              <Fact label="Last sale date" value={formatDate(property.lastSaleDate)} />
              <Fact label="Assessed value" value={formatMoney(property.assessedValue)} />
              <Fact label="Source" value={property.publicRecordSource ?? "—"} />
            </dl>
          </div>
        </div>

        <div className="space-y-6">
          {/* Crowd estimate */}
          <div className="card p-6">
            <h2 className="text-lg font-bold">Human pricing consensus</h2>
            {agg && agg.numberOfPredictions > 0 ? (
              <>
                <div className="mt-3 flex items-baseline gap-2">
                  <p className="text-3xl font-extrabold text-brand-700">
                    {formatMoney(agg.weightedAveragePrediction ?? agg.medianPrediction)}
                  </p>
                  <span className="text-sm text-ink-500">weighted crowd estimate</span>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                  <Fact label="Simple avg" value={formatMoney(agg.simpleAveragePrediction)} />
                  <Fact label="Median" value={formatMoney(agg.medianPrediction)} />
                  <Fact label="Best predictor" value={formatMoney(agg.bestPredictorEstimate)} />
                  <Fact label="Predictions" value={formatNumber(agg.numberOfPredictions)} />
                  <Fact label="Confidence" value={agg.confidenceScore != null ? `${Math.round(agg.confidenceScore)}%` : "—"} />
                  <Fact label="Avg pricer skill" value={agg.averageUserSkill != null ? Math.round(agg.averageUserSkill).toString() : "—"} />
                </div>
                <p className="mt-3 text-xs text-ink-400">
                  A crowd estimate and pricing signal — not an appraisal or broker price opinion.
                </p>
              </>
            ) : (
              <p className="mt-2 text-sm text-ink-500">No predictions yet. Be the first to price it.</p>
            )}
          </div>

          {/* Distribution */}
          <div className="card p-6">
            <h2 className="text-lg font-bold">Prediction distribution</h2>
            {distribution.length === 0 ? (
              <p className="mt-2 text-sm text-ink-500">Not enough predictions yet.</p>
            ) : (
              <div className="mt-4 space-y-2">
                {distribution.map((d, i) => (
                  <div key={i} className="flex items-center gap-2 text-xs">
                    <span className="w-28 shrink-0 text-right text-ink-500">{d.label}</span>
                    <div className="h-5 flex-1 overflow-hidden rounded bg-ink-100">
                      <div className="h-full rounded bg-brand-400" style={{ width: `${(d.count / maxCount) * 100}%` }} />
                    </div>
                    <span className="w-6 text-ink-600">{d.count}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recent predictions */}
      <div className="card overflow-hidden">
        <h2 className="p-4 text-lg font-bold">Recent predictions</h2>
        {predictions.length === 0 ? (
          <p className="px-4 pb-6 text-sm text-ink-500">No predictions yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-ink-50 text-left text-xs uppercase tracking-wide text-ink-500">
              <tr>
                <th className="px-4 py-2">Pricer</th>
                <th className="px-4 py-2 text-right">Guess</th>
                <th className="px-4 py-2 text-right">Error</th>
                <th className="px-4 py-2 text-right">Points</th>
                <th className="hidden px-4 py-2 text-right sm:table-cell">When</th>
              </tr>
            </thead>
            <tbody>
              {predictions.map((p) => (
                <tr key={p.id} className="border-t border-ink-100">
                  <td className="px-4 py-2 font-semibold">{p.user.displayName}</td>
                  <td className="px-4 py-2 text-right">{formatMoney(p.predictedPrice, { compact: true })}</td>
                  <td className="px-4 py-2 text-right">{p.percentageError != null ? formatPercent(p.percentageError) : "—"}</td>
                  <td className="px-4 py-2 text-right font-bold text-brand-700">{p.score != null ? `+${p.score}` : "—"}</td>
                  <td className="hidden px-4 py-2 text-right text-ink-400 sm:table-cell">{formatDate(p.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function Fact({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div>
      <dt className="stat-label">{label}</dt>
      <dd className={`font-semibold ${highlight ? "text-brand-700" : "text-ink-900"}`}>{value}</dd>
    </div>
  );
}

function safeParse(json: string): DistributionBucket[] {
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
