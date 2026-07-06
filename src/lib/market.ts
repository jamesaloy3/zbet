/**
 * Market key normalization. A "market" is the geographic bucket used for
 * local skill and market leaderboards. We prefer city+state, falling back to
 * county+state, then zip, then state. Keys are stable + human readable.
 */

export interface MarketFields {
  city?: string | null;
  county?: string | null;
  state?: string | null;
  zip?: string | null;
}

export function marketKey(p: MarketFields): string {
  const state = (p.state || "").trim().toUpperCase();
  if (p.city && state) return `${state}/${titleCase(p.city)}`;
  if (p.county && state) return `${state}/${titleCase(p.county)} County`;
  if (p.zip) return `ZIP ${p.zip.trim()}`;
  if (state) return state;
  return "Unknown";
}

export function marketLabel(key: string): string {
  return key;
}

function titleCase(s: string): string {
  return s
    .trim()
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}
