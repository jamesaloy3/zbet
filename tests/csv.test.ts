import { describe, it, expect } from "vitest";
import { parseCsv, mapPropertyRows } from "@/lib/csv";
import { marketKey } from "@/lib/market";

describe("parseCsv", () => {
  it("handles quoted fields with commas", () => {
    const rows = parseCsv('address,city\n"1 Main St, Apt 2",Austin\n');
    expect(rows[1][0]).toBe("1 Main St, Apt 2");
    expect(rows[1][1]).toBe("Austin");
  });
  it("handles escaped quotes", () => {
    const rows = parseCsv('a\n"He said ""hi"""\n');
    expect(rows[1][0]).toBe('He said "hi"');
  });
});

describe("mapPropertyRows", () => {
  it("errors when address column is missing", () => {
    const { headerError } = mapPropertyRows("city,state\nAustin,TX");
    expect(headerError).toMatch(/address/i);
  });

  it("parses valid rows and flags invalid numbers", () => {
    const csv = [
      "address,city,state,last_sale_price,square_footage",
      '"1 Main St",Austin,tx,"$450,000",1800',
      '"2 Oak St",Denver,CO,notanumber,1500',
    ].join("\n");
    const { rows } = mapPropertyRows(csv);
    expect(rows).toHaveLength(2);
    expect(rows[0].data?.lastSalePrice).toBe(450000);
    expect(rows[0].data?.state).toBe("TX");
    expect(rows[1].data).toBeUndefined();
    expect(rows[1].errors.length).toBeGreaterThan(0);
  });
});

describe("marketKey", () => {
  it("prefers city/state", () => {
    expect(marketKey({ city: "austin", state: "tx" })).toBe("TX/Austin");
  });
  it("falls back to county then zip then state", () => {
    expect(marketKey({ county: "travis", state: "TX" })).toBe("TX/Travis County");
    expect(marketKey({ zip: "78704" })).toBe("ZIP 78704");
    expect(marketKey({ state: "tx" })).toBe("TX");
    expect(marketKey({})).toBe("Unknown");
  });
});
