import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    configured: true,
    engine: "hybrid",
    available: true,
    providers: ["pexels", "pixabay", "local_library"],
    cached_assets_count: 1420,
  });
}
