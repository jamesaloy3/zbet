import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { mapPropertyRows } from "@/lib/csv";
import { recomputePropertyAggregate } from "@/lib/services";

export const dynamic = "force-dynamic";

interface IngestBody {
  csv: string;
  commit?: boolean;
  source?: string;
}

export async function POST(req: NextRequest) {
  let body: IngestBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (!body.csv || typeof body.csv !== "string") {
    return NextResponse.json({ error: "csv text is required." }, { status: 400 });
  }

  const { rows, headerError } = mapPropertyRows(body.csv);
  if (headerError) {
    return NextResponse.json({ error: headerError }, { status: 400 });
  }

  const valid = rows.filter((r) => r.data);
  const invalid = rows.filter((r) => !r.data);

  // Preview mode: validate only.
  if (!body.commit) {
    return NextResponse.json({
      committed: false,
      totalRows: rows.length,
      validRows: valid.length,
      invalidRows: invalid.length,
      preview: valid.slice(0, 10).map((r) => r.data),
      errors: invalid.map((r) => ({ rowNumber: r.rowNumber, errors: r.errors })),
    });
  }

  // Commit mode: insert valid rows.
  const source = body.source?.trim() || "csv_upload";
  let inserted = 0;
  const createdIds: string[] = [];
  for (const r of valid) {
    const d = r.data!;
    const created = await prisma.property.create({
      data: {
        address: d.address,
        latitude: d.latitude,
        longitude: d.longitude,
        county: d.county,
        city: d.city,
        state: d.state,
        zip: d.zip,
        propertyType: d.propertyType,
        bedroomCount: d.bedroomCount,
        bathroomCount: d.bathroomCount,
        squareFootage: d.squareFootage,
        lotSize: d.lotSize,
        yearBuilt: d.yearBuilt,
        lastSaleDate: d.lastSaleDate ? new Date(d.lastSaleDate) : null,
        lastSalePrice: d.lastSalePrice,
        assessedValue: d.assessedValue,
        publicRecordSource: source,
      },
    });
    createdIds.push(created.id);
    inserted += 1;
  }

  // Initialize empty aggregates for the new properties.
  for (const id of createdIds) {
    await recomputePropertyAggregate(id);
  }

  return NextResponse.json({
    committed: true,
    inserted,
    invalidRows: invalid.length,
    errors: invalid.map((r) => ({ rowNumber: r.rowNumber, errors: r.errors })),
  });
}
