import { NextResponse } from "next/server";
import { getRawCatalogPayloadWithSource } from "@/data/products";

export const dynamic = "force-dynamic";

export async function GET() {
  const { payload, isFallback } = await getRawCatalogPayloadWithSource({ remote: true });

  return NextResponse.json(payload, {
    headers: {
      "Cache-Control": isFallback
        ? "no-store"
        : "public, max-age=60, s-maxage=300, stale-while-revalidate=600",
    },
  });
}
