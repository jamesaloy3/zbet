"use client";

import { formatMoney } from "@/lib/format";

interface Props {
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}

export function PriceSelector({ min, max, step, value, onChange, disabled }: Props) {
  const pct = max > min ? ((value - min) / (max - min)) * 100 : 50;
  return (
    <div className="space-y-4">
      <div className="text-center">
        <p className="stat-label">Your guess</p>
        <p className="text-4xl font-extrabold text-brand-700">{formatMoney(value)}</p>
      </div>

      <div>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(Number(e.target.value))}
          style={{
            background: `linear-gradient(to right, #0c9250 ${pct}%, #d5dae2 ${pct}%)`,
          }}
          aria-label="Price guess slider"
        />
        <div className="mt-1 flex justify-between text-xs font-medium text-ink-500">
          <span>{formatMoney(min, { compact: true })}</span>
          <span>{formatMoney(max, { compact: true })}</span>
        </div>
      </div>

      <div className="flex flex-wrap justify-center gap-2">
        {quickPicks(min, max, step).map((v) => (
          <button
            key={v}
            type="button"
            disabled={disabled}
            onClick={() => onChange(v)}
            className={`rounded-lg border px-3 py-1.5 text-sm font-semibold transition ${
              v === value
                ? "border-brand-600 bg-brand-50 text-brand-700"
                : "border-ink-200 bg-white text-ink-700 hover:border-brand-300"
            }`}
          >
            {formatMoney(v, { compact: true })}
          </button>
        ))}
      </div>
    </div>
  );
}

/** A handful of evenly spaced snap-to buttons across the range. */
function quickPicks(min: number, max: number, step: number): number[] {
  const count = 5;
  const picks: number[] = [];
  for (let i = 0; i < count; i++) {
    const raw = min + ((max - min) * i) / (count - 1);
    picks.push(Math.round(raw / step) * step);
  }
  return Array.from(new Set(picks));
}
