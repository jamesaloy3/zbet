"use client";

import Link from "next/link";
import type { PredictResponse } from "@/lib/types";
import { formatMoney, formatPercent, formatDate, titleCaseWords } from "@/lib/format";

const BAND_STYLES: Record<string, { label: string; className: string }> = {
  elite: { label: "Elite", className: "bg-brand-600 text-white" },
  excellent: { label: "Excellent", className: "bg-brand-500 text-white" },
  good: { label: "Good", className: "bg-emerald-100 text-emerald-800" },
  average: { label: "Average", className: "bg-amber-100 text-amber-800" },
  low: { label: "Off the mark", className: "bg-rose-100 text-rose-800" },
};

export function Feedback({
  result,
  propertyId,
  onNext,
}: {
  result: PredictResponse;
  propertyId: string;
  onNext: () => void;
}) {
  const { prediction, reveal, crowd } = result;
  const band = prediction.band ? BAND_STYLES[prediction.band] : null;

  return (
    <div className="space-y-5">
      {result.newBadges.length > 0 && (
        <div className="rounded-xl border border-brand-200 bg-brand-50 p-3">
          <p className="text-sm font-semibold text-brand-800">New badge{result.newBadges.length > 1 ? "s" : ""} unlocked!</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {result.newBadges.map((b) => (
              <span key={b.id} className="chip bg-white text-brand-800" title={b.description}>
                <span>{b.emoji}</span> {b.label}
              </span>
            ))}
          </div>
        </div>
      )}

      {result.scored ? (
        <div className="text-center">
          <p className="stat-label">Actual sale price</p>
          <p className="text-4xl font-extrabold text-ink-900">{formatMoney(reveal.lastSalePrice)}</p>
          {reveal.lastSaleDate && (
            <p className="text-sm text-ink-500">Sold {formatDate(reveal.lastSaleDate)}</p>
          )}
        </div>
      ) : (
        <div className="rounded-xl bg-ink-100 p-4 text-center text-sm text-ink-600">
          No known sale price for this property yet — your prediction is saved and will be scored
          when public sale data becomes available.
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <MetricCard label="Your guess" value={formatMoney(prediction.predictedPrice)} />
        {result.scored && (
          <>
            <MetricCard label="Off by" value={formatPercent(prediction.percentageError)} sub={formatMoney(prediction.absoluteError ?? undefined)} />
            <MetricCard label="Points" value={`+${prediction.score ?? 0}`} accent />
            <MetricCard
              label="Accuracy"
              value={band?.label ?? "—"}
              badgeClass={band?.className}
            />
          </>
        )}
        {!result.scored && (
          <MetricCard label="Baseline est." value={formatMoney(result.baselineEstimate)} />
        )}
      </div>

      {result.scored && prediction.breakdown && (
        <div className="rounded-xl border border-ink-100 bg-ink-50 p-3 text-sm">
          <p className="font-semibold text-ink-700">How you scored</p>
          <ul className="mt-1 space-y-0.5 text-ink-600">
            <li className="flex justify-between"><span>Base (accuracy)</span><span>+{prediction.breakdown.baseScore}</span></li>
            {prediction.breakdown.tightRangeBonus > 0 && (
              <li className="flex justify-between"><span>Tight-range bonus</span><span>+{prediction.breakdown.tightRangeBonus}</span></li>
            )}
            {prediction.breakdown.difficultyBonus > 0 && (
              <li className="flex justify-between"><span>Difficulty bonus</span><span>+{prediction.breakdown.difficultyBonus}</span></li>
            )}
            {prediction.breakdown.beatCrowdBonus > 0 && (
              <li className="flex justify-between"><span>Beat-the-crowd bonus</span><span>+{prediction.breakdown.beatCrowdBonus}</span></li>
            )}
          </ul>
        </div>
      )}

      <div className="rounded-xl border border-ink-100 p-3">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold text-ink-700">Crowd estimate</p>
          {result.scored && prediction.beatCrowd != null && (
            <span className={`chip ${prediction.beatCrowd ? "bg-brand-100 text-brand-800" : "bg-ink-100 text-ink-600"}`}>
              {prediction.beatCrowd ? "You beat the crowd 🎉" : "Crowd was closer"}
            </span>
          )}
        </div>
        <div className="mt-2 flex flex-wrap items-baseline gap-x-6 gap-y-1 text-sm">
          <span className="text-lg font-bold text-ink-900">{formatMoney(crowd.weightedAverage ?? crowd.median)}</span>
          <span className="text-ink-500">weighted · {crowd.numberOfPredictions} prediction{crowd.numberOfPredictions === 1 ? "" : "s"}</span>
          {crowd.confidenceScore != null && (
            <span className="text-ink-500">confidence {Math.round(crowd.confidenceScore)}%</span>
          )}
        </div>
      </div>

      <div className="rounded-xl bg-ink-900 p-3 text-sm text-ink-100">
        <p className="font-semibold text-white">{reveal.address}</p>
        <p className="mt-0.5 text-ink-300">
          {titleCaseWords(reveal.propertyType)} · {reveal.bedroomCount ?? "?"} bd · {reveal.bathroomCount ?? "?"} ba ·{" "}
          {reveal.squareFootage ? `${reveal.squareFootage.toLocaleString()} sqft` : "size n/a"}
          {reveal.yearBuilt ? ` · built ${reveal.yearBuilt}` : ""}
        </p>
      </div>

      {result.user && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ink-100 px-3 py-2 text-sm">
          <span className="text-ink-600">
            Total score <b className="text-ink-900">{result.user.totalScore.toLocaleString()}</b>
            {" · "}Level <b className="text-ink-900">{result.user.level}</b>
            {result.user.currentStreak > 1 && <> · 🔥 {result.user.currentStreak} streak</>}
          </span>
          {result.percentile != null && (
            <span className="chip bg-brand-100 text-brand-800">Top {100 - result.percentile}% of pricers</span>
          )}
        </div>
      )}

      <div className="flex gap-3">
        <button onClick={onNext} className="btn-primary flex-1 py-3 text-base">Next property →</button>
        <Link href={`/property/${propertyId}`} className="btn-secondary">
          Property details
        </Link>
      </div>
    </div>
  );
}

function MetricCard({
  label,
  value,
  sub,
  accent,
  badgeClass,
}: {
  label: string;
  value: string;
  sub?: string;
  accent?: boolean;
  badgeClass?: string;
}) {
  return (
    <div className="rounded-xl border border-ink-100 bg-white p-3 text-center">
      <p className="stat-label">{label}</p>
      {badgeClass ? (
        <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-sm font-bold ${badgeClass}`}>{value}</span>
      ) : (
        <p className={`text-lg font-bold ${accent ? "text-brand-700" : "text-ink-900"}`}>{value}</p>
      )}
      {sub && <p className="text-xs text-ink-400">{sub}</p>}
    </div>
  );
}
