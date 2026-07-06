import { NextRequest } from "next/server";
import { placeholderSvg } from "@/lib/streetview";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const seed = searchParams.get("seed") ?? "house";
  const w = Number(searchParams.get("w") ?? 800);
  const h = Number(searchParams.get("h") ?? 600);
  const svg = placeholderSvg(seed, Number.isFinite(w) ? w : 800, Number.isFinite(h) ? h : 600);
  return new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml",
      "Cache-Control": "public, max-age=86400",
    },
  });
}
