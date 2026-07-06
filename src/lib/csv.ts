/**
 * Minimal, dependency-free CSV parser + property-record mapper for the admin
 * ingestion flow. Handles quoted fields, escaped quotes, and CRLF/LF newlines.
 * Not a full RFC-4180 implementation, but robust enough for assessor exports.
 */

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let field = "";
  let row: string[] = [];
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (c === "\r") {
      // ignore; handled by following \n
    } else {
      field += c;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
}

export interface ParsedPropertyRow {
  address: string;
  latitude: number | null;
  longitude: number | null;
  county: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  propertyType: string | null;
  bedroomCount: number | null;
  bathroomCount: number | null;
  squareFootage: number | null;
  lotSize: number | null;
  yearBuilt: number | null;
  lastSaleDate: string | null;
  lastSalePrice: number | null;
  assessedValue: number | null;
}

export interface RowResult {
  rowNumber: number;
  data?: ParsedPropertyRow;
  errors: string[];
}

export const CSV_COLUMNS = [
  "address",
  "latitude",
  "longitude",
  "county",
  "city",
  "state",
  "zip",
  "property_type",
  "bedroom_count",
  "bathroom_count",
  "square_footage",
  "lot_size",
  "year_built",
  "last_sale_date",
  "last_sale_price",
  "assessed_value",
] as const;

/** Parse + validate CSV text into typed property rows with per-row errors. */
export function mapPropertyRows(text: string): { rows: RowResult[]; headerError: string | null } {
  const raw = parseCsv(text);
  if (raw.length === 0) return { rows: [], headerError: "CSV appears to be empty." };

  const header = raw[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, "_"));
  if (!header.includes("address")) {
    return { rows: [], headerError: "Missing required 'address' column." };
  }
  const idx = (name: string) => header.indexOf(name);

  const results: RowResult[] = [];
  for (let r = 1; r < raw.length; r++) {
    const cells = raw[r];
    const errors: string[] = [];
    const get = (name: string) => {
      const i = idx(name);
      return i >= 0 ? (cells[i] ?? "").trim() : "";
    };

    const address = get("address");
    if (!address) errors.push("address is required");

    const num = (name: string, opts?: { int?: boolean }) => {
      const v = get(name);
      if (!v) return null;
      const cleaned = v.replace(/[$,\s]/g, "");
      const n = opts?.int ? parseInt(cleaned, 10) : parseFloat(cleaned);
      if (Number.isNaN(n)) {
        errors.push(`${name} is not a number ("${v}")`);
        return null;
      }
      return n;
    };

    const data: ParsedPropertyRow = {
      address,
      latitude: num("latitude"),
      longitude: num("longitude"),
      county: get("county") || null,
      city: get("city") || null,
      state: get("state").toUpperCase() || null,
      zip: get("zip") || null,
      propertyType: normalizeType(get("property_type")),
      bedroomCount: num("bedroom_count", { int: true }),
      bathroomCount: num("bathroom_count"),
      squareFootage: num("square_footage", { int: true }),
      lotSize: num("lot_size", { int: true }),
      yearBuilt: num("year_built", { int: true }),
      lastSaleDate: normalizeDate(get("last_sale_date"), errors),
      lastSalePrice: num("last_sale_price", { int: true }),
      assessedValue: num("assessed_value", { int: true }),
    };

    results.push({ rowNumber: r + 1, data: errors.length ? undefined : data, errors });
  }

  return { rows: results, headerError: null };
}

function normalizeType(v: string): string | null {
  if (!v) return null;
  return v.trim().toLowerCase().replace(/\s+/g, "_");
}

function normalizeDate(v: string, errors: string[]): string | null {
  if (!v) return null;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) {
    errors.push(`last_sale_date is not a valid date ("${v}")`);
    return null;
  }
  return d.toISOString();
}
