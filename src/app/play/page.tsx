"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { StreetViewImage } from "@/components/StreetViewImage";
import { PriceSelector } from "@/components/PriceSelector";
import { Feedback } from "@/components/Feedback";
import { GAME_MODES, isGameMode, type GameMode } from "@/lib/modes";
import { titleCaseWords } from "@/lib/format";
import type { PlayPayload, PredictResponse } from "@/lib/types";

const PLAYABLE_MODES: GameMode[] = ["quick", "recently_sold", "blind", "public_records"];

function PlayInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const modeParam = searchParams.get("mode");
  const mode: GameMode = isGameMode(modeParam) ? modeParam : "quick";
  const market = searchParams.get("market");

  const [payload, setPayload] = useState<PlayPayload | null>(null);
  const [guess, setGuess] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PredictResponse | null>(null);
  const startTimeRef = useRef<number>(Date.now());

  const loadNext = useCallback(async () => {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const qs = new URLSearchParams({ mode });
      if (market) qs.set("market", market);
      const res = await fetch(`/api/next-property?${qs.toString()}`);
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || "Could not load a property.");
      }
      const data: PlayPayload = await res.json();
      setPayload(data);
      const mid = Math.round((data.range.min + data.range.max) / 2 / data.range.step) * data.range.step;
      setGuess(mid);
      startTimeRef.current = Date.now();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, [mode, market]);

  useEffect(() => {
    loadNext();
  }, [loadNext]);

  async function submitGuess() {
    if (!payload) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId: payload.property.id,
          predictedPrice: guess,
          rangeMin: payload.range.min,
          rangeMax: payload.range.max,
          rangeStep: payload.range.step,
          baselineEstimate: payload.baselineEstimate,
          timeSpentMs: Date.now() - startTimeRef.current,
        }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || "Could not submit your guess.");
      }
      const data: PredictResponse = await res.json();
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  function changeMode(next: GameMode) {
    router.push(`/play?mode=${next}`);
  }

  const modeDef = GAME_MODES[mode];

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {/* Mode selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {PLAYABLE_MODES.map((m) => (
            <button
              key={m}
              onClick={() => changeMode(m)}
              className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
                m === mode ? "bg-brand-600 text-white" : "bg-white text-ink-700 hover:bg-ink-100 border border-ink-200"
              }`}
            >
              {GAME_MODES[m].label}
            </button>
          ))}
        </div>
        {payload && (
          <span className="text-xs text-ink-500">{payload.remainingUnplayed} new in this pool</span>
        )}
      </div>
      <p className="text-sm text-ink-500">{modeDef.description}</p>

      <div className="card overflow-hidden">
        {loading ? (
          <div className="grid aspect-[4/3] place-items-center">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-ink-300 border-t-brand-600" />
          </div>
        ) : error && !payload ? (
          <div className="p-8 text-center">
            <p className="font-semibold text-rose-700">{error}</p>
            <button onClick={loadNext} className="btn-secondary mt-4">Try again</button>
          </div>
        ) : payload ? (
          <div>
            <StreetViewImage
              src={payload.property.streetViewUrl}
              alt={`Property in ${payload.property.city ?? "unknown city"}`}
            />

            <div className="p-5">
              {/* Location + facts */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="chip bg-ink-100">
                  📍 {payload.property.city}, {payload.property.state} {payload.property.zip}
                </span>
                {payload.property.facts && (
                  <>
                    {payload.property.facts.propertyType && (
                      <span className="chip">{titleCaseWords(payload.property.facts.propertyType)}</span>
                    )}
                    {payload.property.facts.bedroomCount != null && (
                      <span className="chip">{payload.property.facts.bedroomCount} bd</span>
                    )}
                    {payload.property.facts.bathroomCount != null && (
                      <span className="chip">{payload.property.facts.bathroomCount} ba</span>
                    )}
                    {payload.property.facts.squareFootage != null && (
                      <span className="chip">{payload.property.facts.squareFootage.toLocaleString()} sqft</span>
                    )}
                    {payload.property.facts.yearBuilt != null && (
                      <span className="chip">built {payload.property.facts.yearBuilt}</span>
                    )}
                  </>
                )}
              </div>

              <div className="mt-6">
                {result ? (
                  <Feedback result={result} propertyId={payload.property.id} onNext={loadNext} />
                ) : (
                  <div className="space-y-6">
                    <PriceSelector
                      min={payload.range.min}
                      max={payload.range.max}
                      step={payload.range.step}
                      value={guess}
                      onChange={setGuess}
                      disabled={submitting}
                    />
                    {error && <p className="text-center text-sm text-rose-600">{error}</p>}
                    <button
                      onClick={submitGuess}
                      disabled={submitting}
                      className="btn-primary w-full py-3 text-base"
                    >
                      {submitting ? "Scoring…" : "Lock in my guess"}
                    </button>
                    <p className="text-center text-xs text-ink-400">
                      Range adapts to your skill · centered on a public-record baseline estimate
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default function PlayPage() {
  return (
    <Suspense fallback={<div className="py-20 text-center text-ink-500">Loading game…</div>}>
      <PlayInner />
    </Suspense>
  );
}
