/**
 * Google Street View integration.
 *
 * We build Street View Static API image URLs server-side (or client-side using
 * the public key). If no API key is configured, we fall back to a deterministic
 * SVG placeholder so the game is fully playable in local development with the
 * seed data and no billing account.
 *
 * Docs: https://developers.google.com/maps/documentation/streetview
 */

export interface StreetViewParams {
  latitude?: number | null;
  longitude?: number | null;
  address?: string | null;
  width?: number;
  height?: number;
  heading?: number;
  pitch?: number;
  fov?: number;
}

const STATIC_BASE = "https://maps.googleapis.com/maps/api/streetview";

/**
 * Build a Street View Static image URL. Returns a placeholder data-URI-free
 * route when no key is available (see `/api/streetview-placeholder`).
 */
export function streetViewImageUrl(params: StreetViewParams): string {
  const key = process.env.GOOGLE_MAPS_API_KEY || process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  const width = params.width ?? 800;
  const height = params.height ?? 600;

  if (!key) {
    return placeholderUrl(params, width, height);
  }

  const location =
    params.latitude != null && params.longitude != null
      ? `${params.latitude},${params.longitude}`
      : params.address ?? "";

  const q = new URLSearchParams({
    size: `${width}x${height}`,
    location,
    fov: String(params.fov ?? 80),
    heading: String(params.heading ?? 0),
    pitch: String(params.pitch ?? 0),
    return_error_code: "true",
    key,
  });
  return `${STATIC_BASE}?${q.toString()}`;
}

/** Metadata endpoint URL (free) — useful to check if imagery exists. */
export function streetViewMetadataUrl(params: StreetViewParams): string | null {
  const key = process.env.GOOGLE_MAPS_API_KEY;
  if (!key) return null;
  const location =
    params.latitude != null && params.longitude != null
      ? `${params.latitude},${params.longitude}`
      : params.address ?? "";
  const q = new URLSearchParams({ location, key });
  return `${STATIC_BASE}/metadata?${q.toString()}`;
}

export function hasStreetViewKey(): boolean {
  return Boolean(process.env.GOOGLE_MAPS_API_KEY || process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY);
}

function placeholderUrl(params: StreetViewParams, width: number, height: number): string {
  const seed = encodeURIComponent(
    params.address || `${params.latitude ?? 0},${params.longitude ?? 0}`,
  );
  return `/api/streetview-placeholder?seed=${seed}&w=${width}&h=${height}`;
}

/**
 * Deterministic SVG "house" placeholder so the game is visually functional
 * without a Google API key. Not meant to be pretty — just clearly a stand-in.
 */
export function placeholderSvg(seed: string, width: number, height: number): string {
  const hash = simpleHash(seed);
  const hue = hash % 360;
  const hue2 = (hue + 40) % 360;
  const houseHue = (hash * 7) % 360;
  const roofSkew = (hash % 20) - 10;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 800 600">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="hsl(${hue2},70%,78%)"/>
      <stop offset="100%" stop-color="hsl(${hue},55%,88%)"/>
    </linearGradient>
  </defs>
  <rect width="800" height="600" fill="url(#sky)"/>
  <rect y="430" width="800" height="170" fill="hsl(110,25%,55%)"/>
  <rect y="470" width="800" height="20" fill="#4b5563" opacity="0.5"/>
  <g transform="translate(250,250)">
    <polygon points="${-30 + roofSkew},80 150,${-20 + roofSkew} 330,80" fill="hsl(${(houseHue + 200) % 360},35%,40%)"/>
    <rect x="10" y="80" width="280" height="150" fill="hsl(${houseHue},45%,72%)"/>
    <rect x="60" y="120" width="55" height="55" fill="#bae6fd" stroke="#334155" stroke-width="4"/>
    <rect x="185" y="120" width="55" height="55" fill="#bae6fd" stroke="#334155" stroke-width="4"/>
    <rect x="125" y="150" width="50" height="80" fill="hsl(${(houseHue + 180) % 360},40%,45%)"/>
  </g>
  <text x="400" y="560" font-family="system-ui, sans-serif" font-size="22" fill="#334155" text-anchor="middle" opacity="0.7">Street View placeholder — add GOOGLE_MAPS_API_KEY for real imagery</text>
</svg>`;
}

function simpleHash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}
