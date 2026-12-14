import { NextResponse } from "next/server";
import { DEFAULT_STYLES } from "@/lib/studio-registries-fallback";
import catalog from "@/lib/lumreels-catalog.json";

export async function GET() {
  return NextResponse.json({
    ok: true,
    styles: DEFAULT_STYLES,
    lumreels_count: (catalog as unknown[]).length,
  });
}
