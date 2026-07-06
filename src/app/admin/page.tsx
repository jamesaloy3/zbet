"use client";

import { useState } from "react";
import { CSV_COLUMNS } from "@/lib/csv";

const EXAMPLE_CSV = `address,latitude,longitude,county,city,state,zip,property_type,bedroom_count,bathroom_count,square_footage,lot_size,year_built,last_sale_date,last_sale_price,assessed_value
"742 Evergreen Terrace, Springfield, IL 62704",39.7817,-89.6501,Sangamon,Springfield,IL,62704,single_family,3,2,1650,7000,1965,2021-06-15,245000,230000`;

interface PreviewResponse {
  committed: boolean;
  totalRows?: number;
  validRows?: number;
  invalidRows?: number;
  inserted?: number;
  preview?: Record<string, unknown>[];
  errors?: { rowNumber: number; errors: string[] }[];
  error?: string;
}

export default function AdminPage() {
  const [csv, setCsv] = useState("");
  const [source, setSource] = useState("");
  const [result, setResult] = useState<PreviewResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(commit: boolean) {
    setLoading(true);
    setError(null);
    if (commit) setResult(null);
    try {
      const res = await fetch("/api/admin/ingest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csv, commit, source: source || undefined }),
      });
      const data: PreviewResponse = await res.json();
      if (!res.ok) throw new Error(data.error || "Ingestion failed.");
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsv(await file.text());
    setResult(null);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">Property ingestion</h1>
        <p className="mt-1 text-ink-600">
          Upload a CSV of public/county property records. Validate first, then import. Only public
          record fields are stored — never owner names or contact info.
        </p>
      </div>

      <div className="card p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-bold">1. Paste or upload CSV</h2>
          <div className="flex items-center gap-2">
            <input type="file" accept=".csv,text/csv" onChange={onFile} className="text-sm" />
            <button onClick={() => setCsv(EXAMPLE_CSV)} className="btn-ghost text-sm">Load example</button>
          </div>
        </div>
        <textarea
          value={csv}
          onChange={(e) => { setCsv(e.target.value); setResult(null); }}
          placeholder="Paste CSV content here…"
          rows={8}
          className="mt-3 w-full rounded-xl border border-ink-200 p-3 font-mono text-xs focus:border-brand-400 focus:outline-none"
        />
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <input
            value={source}
            onChange={(e) => setSource(e.target.value)}
            placeholder="Source label (e.g. travis_county_2023)"
            className="flex-1 rounded-xl border border-ink-200 px-3 py-2 text-sm focus:border-brand-400 focus:outline-none"
          />
          <button onClick={() => run(false)} disabled={loading || !csv.trim()} className="btn-secondary">
            {loading ? "Validating…" : "Validate / preview"}
          </button>
          <button
            onClick={() => run(true)}
            disabled={loading || !csv.trim() || !result || !result.validRows}
            className="btn-primary"
          >
            Import valid rows
          </button>
        </div>
        {error && <p className="mt-3 text-sm text-rose-600">{error}</p>}
      </div>

      <details className="card p-4 text-sm">
        <summary className="cursor-pointer font-semibold">Expected columns</summary>
        <p className="mt-2 text-ink-600">
          Header row required. <code className="rounded bg-ink-100 px-1">address</code> is mandatory; all
          others are optional. Recognized columns:
        </p>
        <div className="mt-2 flex flex-wrap gap-1">
          {CSV_COLUMNS.map((c) => (
            <code key={c} className="rounded bg-ink-100 px-1.5 py-0.5 text-xs">{c}</code>
          ))}
        </div>
      </details>

      {result && (
        <div className="card p-6">
          <h2 className="font-bold">{result.committed ? "Import complete" : "Validation results"}</h2>
          <div className="mt-3 flex flex-wrap gap-4 text-sm">
            {result.committed ? (
              <>
                <Badge label="Imported" value={result.inserted ?? 0} good />
                <Badge label="Skipped (invalid)" value={result.invalidRows ?? 0} />
              </>
            ) : (
              <>
                <Badge label="Total rows" value={result.totalRows ?? 0} />
                <Badge label="Valid" value={result.validRows ?? 0} good />
                <Badge label="Invalid" value={result.invalidRows ?? 0} />
              </>
            )}
          </div>

          {result.errors && result.errors.length > 0 && (
            <div className="mt-4">
              <p className="text-sm font-semibold text-rose-700">Row errors</p>
              <ul className="mt-1 max-h-48 space-y-1 overflow-auto text-xs text-rose-600">
                {result.errors.map((e) => (
                  <li key={e.rowNumber}>Row {e.rowNumber}: {e.errors.join(", ")}</li>
                ))}
              </ul>
            </div>
          )}

          {!result.committed && result.preview && result.preview.length > 0 && (
            <div className="mt-4 overflow-auto">
              <p className="text-sm font-semibold">Preview (first {result.preview.length})</p>
              <table className="mt-1 w-full text-left text-xs">
                <thead className="text-ink-500">
                  <tr>
                    <th className="py-1 pr-3">Address</th>
                    <th className="py-1 pr-3">City</th>
                    <th className="py-1 pr-3">Type</th>
                    <th className="py-1 pr-3">Last sale</th>
                  </tr>
                </thead>
                <tbody>
                  {result.preview.map((r, i) => (
                    <tr key={i} className="border-t border-ink-100">
                      <td className="py-1 pr-3">{String(r.address ?? "")}</td>
                      <td className="py-1 pr-3">{String(r.city ?? "")}, {String(r.state ?? "")}</td>
                      <td className="py-1 pr-3">{String(r.propertyType ?? "")}</td>
                      <td className="py-1 pr-3">{r.lastSalePrice ? `$${Number(r.lastSalePrice).toLocaleString()}` : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Badge({ label, value, good }: { label: string; value: number; good?: boolean }) {
  return (
    <div className={`rounded-xl px-4 py-2 ${good ? "bg-brand-50 text-brand-800" : "bg-ink-100 text-ink-700"}`}>
      <p className="text-xl font-bold">{value}</p>
      <p className="text-xs">{label}</p>
    </div>
  );
}
